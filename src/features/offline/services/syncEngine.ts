import { getCurrentAccessToken, getSupabaseClient } from '@/src/services/supabase'
import type { ListItem } from '@/src/features/dashboard/types'
import { fetchListShareMembers, reorderListItems, setProductPrice, updateShoppingListName } from '@/src/features/dashboard/services/listDetailService'
import { insertProduct, insertStartingPrice } from '@/src/features/products/services/productsService'
import { reorderUserLists } from '@/src/features/dashboard/services/listsService'
import { getListChannel, publishRealtimeEvent, publishUserListsChanged } from '@/src/features/dashboard/services/realtimeService'
import type { NewPendingOp, PendingOp } from '@/src/features/offline/types'
import { isOfflineError, isReachable, subscribeToConnectivity } from '@/src/features/offline/services/connectivity'
import { applyPendingLists, applyPendingOps, applyPendingProducts, countPendingChanges, mergePendingOp, nextPendingOp } from '@/src/features/offline/services/pendingOps'
import { readListSnapshot, readOutbox, restoreOutbox, savedListIds, updateSavedLists, updateSavedProducts, writeListSnapshot, writeOutbox } from '@/src/features/offline/services/offlineStorage'

export type SyncStatus = {
  offline: boolean
  pending: number
  syncing: boolean
  /** A change the server refused, to tell the user. */
  notice: string
}

type SendResult =
  | { kind: 'done'; item?: ListItem }
  | { kind: 'moved'; itemId: string }
  | { kind: 'gone' }
  | { kind: 'auth' }
  | { kind: 'retry' }
  | { kind: 'refused' }

const SEND_TIMEOUT_MS = 12_000
const RETRY_BASE_MS = 5_000
const RETRY_MAX_MS = 60_000
const MAX_ATTEMPTS_ON_CONFLICT = 5
/** Failures of the server in one run before leaving the rest for later. */
const MAX_STUCK = 3
const CONFIRMED_KEPT = 200
const INITIAL_STATUS: SyncStatus = { offline: false, pending: 0, syncing: false, notice: '' }

let userId: string | null = null
let refreshSession: () => Promise<boolean> = async () => false
let status = INITIAL_STATUS
let sendingId: string | null = null
let running = false
let runAgain = false
let retryTimer: ReturnType<typeof setTimeout> | undefined
let retryCount = 0
let publishing: Promise<unknown> = Promise.resolve()
/** Sent changes, for loads that started before they were saved. */
let confirmed: { op: PendingOp; at: number }[] = []
/** Items whose id changed because someone else had already added the product. */
const movedItems = new Map<string, string>()
const statusListeners = new Set<() => void>()
const reloadListeners = new Set<() => void>()

function setStatus(patch: Partial<SyncStatus>) {
  const next = { ...status, ...patch }
  if (next.offline === status.offline && next.pending === status.pending && next.syncing === status.syncing && next.notice === status.notice) return
  status = next
  for (const listener of statusListeners) listener()
}

function refreshStatus() {
  setStatus({
    // Without a token the data cannot be read either, whatever the network says.
    offline: Boolean(userId) && (!isReachable() || !getCurrentAccessToken()),
    pending: userId ? countPendingChanges(readOutbox(userId)) : 0,
  })
}

export function subscribeToSyncStatus(listener: () => void) {
  statusListeners.add(listener)
  return () => {
    statusListeners.delete(listener)
  }
}

export const getSyncStatus = () => status
export const getServerSyncStatus = () => INITIAL_STATUS
export const clearSyncNotice = () => setStatus({ notice: '' })
export const updateSyncStatus = refreshStatus

/** Screens reload when the connection is back or the server ended up different from what they show. */
export function subscribeToSyncReload(listener: () => void) {
  reloadListeners.add(listener)
  return () => {
    reloadListeners.delete(listener)
  }
}

export function requestSyncReload() {
  for (const listener of reloadListeners) listener()
}

export function startSync(options: { userId: string; refreshSession: () => Promise<boolean> }) {
  userId = options.userId
  refreshSession = options.refreshSession
  const unsubscribe = subscribeToConnectivity(refreshStatus)
  refreshStatus()
  void restoreOutbox(options.userId).then((restored) => {
    if (userId !== options.userId) return
    refreshStatus()
    if (restored) requestSyncReload()
    void flushPendingOps()
  })
  return () => {
    unsubscribe()
    clearTimeout(retryTimer)
    userId = null
    confirmed = []
    movedItems.clear()
    setStatus(INITIAL_STATUS)
  }
}

/** Saves the change on the device and sends it as soon as possible. False if it could not be saved. */
export function enqueueItemChange(change: NewPendingOp) {
  if (!userId) return false
  const itemId = movedItems.get(change.itemId) ?? change.itemId
  const queue = mergePendingOp(readOutbox(userId), { ...change, itemId }, sendingId, crypto.randomUUID(), new Date().toISOString())
  if (!writeOutbox(userId, queue)) return false
  // Other screens read it from there, also without a connection.
  saveOnDevice(userId, queue)
  refreshStatus()
  void flushPendingOps()
  return true
}

/** Local changes a load that started at `since` may not include. Products and prices are shared by all the lists. */
export function localOpsSince(listId: string | null, since: number) {
  return allLocalOpsSince(since).filter((op) => op.listId === listId || isOfProduct(op))
}

export function allLocalOpsSince(since: number): PendingOp[] {
  if (!userId) return []
  return [...confirmed.filter((entry) => entry.at >= since).map((entry) => entry.op), ...readOutbox(userId)]
}

/** Seen in every list that has the product, and in the catalogue. */
function isOfProduct(op: PendingOp) {
  return op.type === 'product' || op.type === 'price'
}

function classifyError(error: { message?: string; code?: string }, httpStatus: number): SendResult {
  if (httpStatus === 401) return { kind: 'auth' }
  if (isOfflineError(error) || httpStatus === 0 || httpStatus === 408 || httpStatus === 429 || httpStatus >= 500) return { kind: 'retry' }
  return { kind: 'refused' }
}

async function sendOp(op: PendingOp): Promise<SendResult> {
  const items = () => getSupabaseClient().from('shopping_list_items')
  const signal = AbortSignal.timeout(SEND_TIMEOUT_MS)

  if (op.type === 'product') {
    // The id is made on this device, so sending it again finds our own product.
    const { error, status: httpStatus } = await insertProduct(op.product).abortSignal(signal)
    if (error && error.code !== '23505') return classifyError(error, httpStatus)
    if (op.product.current_price !== null) {
      const history = await insertStartingPrice(op.productId, op.product.current_price).abortSignal(signal)
      if (history.error && history.error.code !== '23505') {
        const failure = classifyError(history.error, history.status)
        // The product is saved: a refused history entry must not undo it.
        if (failure.kind !== 'refused') return failure
      }
    }
    return { kind: 'done' }
  }

  if (op.type === 'add') {
    const { data, error, status: httpStatus } = await items()
      .insert([{ id: op.itemId, list_id: op.listId, product_id: op.productId, quantity: 1 }])
      .select('*')
      .abortSignal(signal)
      .single()
    if (!error) return { kind: 'done', item: { ...(data as ListItem), product: op.product } }
    if (error.code !== '23505') return classifyError(error, httpStatus)

    // Already there: our own insert whose answer was lost, or another member's.
    const existing = await items().select('id').eq('list_id', op.listId).eq('product_id', op.productId).maybeSingle()
    if (existing.error) return classifyError(existing.error, existing.status)
    if (!existing.data) return op.attempts < MAX_ATTEMPTS_ON_CONFLICT ? { kind: 'retry' } : { kind: 'refused' }
    return existing.data.id === op.itemId ? { kind: 'done' } : { kind: 'moved', itemId: existing.data.id as string }
  }

  if (op.type === 'remove') {
    const { error, status: httpStatus } = await items().delete().eq('id', op.itemId).abortSignal(signal)
    return error ? classifyError(error, httpStatus) : { kind: 'done' }
  }

  if (op.type === 'price') {
    const { error, status: httpStatus } = await setProductPrice(op.listId, op.productId, op.price).abortSignal(signal)
    return error ? classifyError(error, httpStatus) : { kind: 'done' }
  }

  if (op.type === 'rename') {
    const { data, error, status: httpStatus } = await updateShoppingListName(op.listId, op.name).abortSignal(signal)
    if (error) return classifyError(error, httpStatus)
    return data.length > 0 ? { kind: 'done' } : { kind: 'gone' }
  }

  if (op.type === 'order' || op.type === 'lists-order') {
    const request = op.type === 'order' ? reorderListItems(op.listId, op.orderedIds) : reorderUserLists(op.orderedIds)
    const { error, status: httpStatus } = await request.abortSignal(signal)
    return error ? classifyError(error, httpStatus) : { kind: 'done' }
  }

  const values = op.type === 'checked' ? { checked: op.checked } : { quantity: op.quantity }
  const { data, error, status: httpStatus } = await items().update(values).eq('id', op.itemId).select('id').abortSignal(signal)
  if (error) return classifyError(error, httpStatus)
  return data.length > 0 ? { kind: 'done' } : { kind: 'gone' }
}

/** What the members of the list see at once; null if the change is only the user's. */
function describeOp(op: PendingOp, item?: ListItem) {
  switch (op.type) {
    case 'add':
      return { action: 'item_added', item, product: op.product }
    case 'checked':
      return { action: 'item_checked', checked: op.checked }
    case 'quantity':
      return { action: 'item_quantity', quantity: op.quantity }
    case 'price':
      return { action: 'product_price', price: op.price }
    case 'remove':
      return { action: 'item_removed' }
    case 'rename':
      return { action: 'list_renamed', list_name: op.name }
    case 'order':
      return { action: 'items_reordered', ordered_item_ids: op.orderedIds }
    // A product is only the user's until it is added to a list.
    case 'product':
    case 'lists-order':
      return null
  }
}

/** Has the dashboards of the members, and the user's other devices, reload. */
async function notifyMembers(listId: string, senderId: string, action: string) {
  const { data } = await fetchListShareMembers(listId)
  const members = ((data as { user_id?: string }[] | null) ?? []).flatMap((member) => (member.user_id ? [member.user_id] : []))
  await Promise.allSettled([senderId, ...members].map((memberId) => publishUserListsChanged(memberId, listId, action, senderId)))
}

/** Tells the other members, in order and without holding up the queue. */
function publishOp(op: PendingOp, senderId: string, item?: ListItem) {
  const change = describeOp(op, item)
  if (!change) return
  const ids = op.productId ? { item_id: op.itemId, product_id: op.productId } : {}
  const payload = { list_id: op.listId, user_id: senderId, ...ids, timestamp: new Date().toISOString(), ...change }
  publishing = publishing
    .then(() => publishRealtimeEvent(getListChannel(op.listId), 'list_changed', payload))
    .then(() => (op.type === 'rename' ? notifyMembers(op.listId, senderId, 'updated') : undefined))
    .catch(() => undefined)
}

/** Brings what is saved on the device up to date with these changes. */
function saveOnDevice(owner: string, ops: PendingOp[]) {
  if (ops.some(isOfProduct)) updateSavedProducts(owner, (products) => applyPendingProducts(products, ops))
  if (ops.some((op) => op.type === 'rename' || op.type === 'lists-order')) updateSavedLists(owner, (lists) => applyPendingLists(lists, ops))
  const listIds = ops.some((op) => op.type === 'price') ? savedListIds(owner) : new Set(ops.map((op) => op.listId).filter(Boolean))
  for (const listId of listIds) {
    const snapshot = readListSnapshot(owner, listId)
    if (!snapshot) continue
    const own = ops.filter((op) => op.listId === listId || isOfProduct(op))
    writeListSnapshot(owner, { list: applyPendingLists([snapshot.list], own)[0], items: applyPendingOps(snapshot.items, own) })
  }
}

function scheduleRetry() {
  clearTimeout(retryTimer)
  retryTimer = setTimeout(() => void flushPendingOps(), Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** retryCount))
  retryCount += 1
}

async function sendQueue(owner: string) {
  let refreshed = false
  let needsReload = false
  // Changes the server could not take now: the others do not wait for them.
  const stuck = new Set<string>()

  while (userId === owner && isReachable() && getCurrentAccessToken()) {
    const op = nextPendingOp(readOutbox(owner), stuck)
    if (!op) break

    // Noted before sending: if the app dies now, the server may already have it.
    sendingId = op.id
    writeOutbox(owner, readOutbox(owner).map((queued) => (queued.id === op.id ? { ...queued, attempts: queued.attempts + 1 } : queued)))
    const result = await sendOp({ ...op, attempts: op.attempts + 1 })
    sendingId = null
    if (userId !== owner) return

    if (result.kind === 'auth') {
      if (!refreshed && (await refreshSession())) {
        refreshed = true
        continue
      }
      scheduleRetry()
      break
    }
    if (result.kind === 'retry') {
      stuck.add(op.id)
      if (stuck.size >= MAX_STUCK) break
      continue
    }

    let queue = readOutbox(owner).filter((queued) => queued.id !== op.id)
    if (result.kind === 'moved') {
      movedItems.set(op.itemId, result.itemId)
      queue = queue.map((queued) => {
        if (queued.itemId === op.itemId) return { ...queued, itemId: result.itemId }
        if (queued.type !== 'order') return queued
        return { ...queued, orderedIds: queued.orderedIds.map((id) => (id === op.itemId ? result.itemId : id)) }
      })
    }
    if (result.kind === 'refused' && op.type === 'add') queue = queue.filter((queued) => queued.itemId !== op.itemId || queued.type === 'price')
    // Nothing else of a product that could not be created can work.
    if (result.kind === 'refused' && op.type === 'product') queue = queue.filter((queued) => queued.productId !== op.productId)
    writeOutbox(owner, queue)

    if (result.kind === 'done') {
      confirmed = [...confirmed.slice(-CONFIRMED_KEPT), { op, at: Date.now() }]
      saveOnDevice(owner, [op, ...queue])
      // Without the saved item (answer lost) the others reload the whole list.
      publishOp(op, owner, result.item)
    } else {
      needsReload = true
      if (result.kind === 'refused') setStatus({
          notice:
            op.type === 'product'
              ? `No se pudo crear «${op.product.title}».`
              : 'Un cambio no se pudo guardar: ya no tienes acceso a la lista o el producto no existe.',
        })
    }
    refreshStatus()
  }

  if (stuck.size > 0) scheduleRetry()
  else if (readOutbox(owner).length === 0) retryCount = 0
  if (needsReload && userId === owner) requestSyncReload()
}

/** Sends the waiting changes, in the order of `nextPendingOp`. Only one run at a time, also across tabs. */
export async function flushPendingOps() {
  if (running) {
    runAgain = true
    return
  }
  const owner = userId
  if (!owner || readOutbox(owner).length === 0) return

  running = true
  clearTimeout(retryTimer)
  setStatus({ syncing: true })
  try {
    if (navigator.locks) await navigator.locks.request('cesta-sync', () => sendQueue(owner))
    else await sendQueue(owner)
  } catch {
    scheduleRetry()
  } finally {
    sendingId = null
    running = false
    setStatus({ syncing: false })
    refreshStatus()
  }
  if (runAgain) {
    runAgain = false
    // After a failure the timer decides when to try again.
    if (retryCount === 0) await flushPendingOps()
  }
}
