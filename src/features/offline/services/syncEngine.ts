import { getCurrentAccessToken, getSupabaseClient } from '@/src/services/supabase'
import type { ThemePreference } from '@/src/types/auth'
import type { ListItem } from '@/src/features/dashboard/types'
import { deleteShoppingList, fetchListShareMembers, reorderListItems, setProductPrice, updateShoppingListName } from '@/src/features/dashboard/services/listDetailService'
import { insertProduct, insertStartingPrice, updateProductArchived, updateProductCategory, updateProductDetails } from '@/src/features/products/services/productsService'
import { insertList, insertListItems, reorderUserLists } from '@/src/features/dashboard/services/listsService'
import { getListChannel, publishRealtimeEvent, publishUserListsChanged } from '@/src/features/dashboard/services/realtimeService'
import type { NewPendingOp, PendingOp } from '@/src/features/offline/types'
import { isOfflineError, isReachable, subscribeToConnectivity } from '@/src/features/offline/services/connectivity'
import { applyPendingLists, applyPendingOps, applyPendingProducts, countPendingChanges, isProductEdit, mergePendingOp, nextPendingOp } from '@/src/features/offline/services/pendingOps'
import { readListSnapshot, readOutbox, removeListSnapshot, restoreOutbox, savedListIds, updateSavedLists, updateSavedProducts, writeListSnapshot, writeOutbox } from '@/src/features/offline/services/offlineStorage'

export type SyncStatus = {
  offline: boolean
  pending: number
  syncing: boolean
  /** A change the server refused, to tell the user. */
  notice: string
}

/** Saves the theme in the account. Resolves to the HTTP status. */
export type SaveTheme = (theme: ThemePreference) => Promise<number>

type SendResult =
  /** `memberIds`: who had the list, when it is no longer there to ask. */
  | { kind: 'done'; item?: ListItem; memberIds?: string[] }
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
let saveTheme: SaveTheme = async () => 503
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

export function startSync(options: { userId: string; refreshSession: () => Promise<boolean>; saveTheme: SaveTheme }) {
  userId = options.userId
  saveTheme = options.saveTheme
  refreshSession = options.refreshSession
  const unsubscribe = subscribeToConnectivity(refreshStatus)
  refreshStatus()
  void restoreOutbox(options.userId).then((restored) => {
    if (userId !== options.userId) return
    refreshStatus()
    if (restored) {
      saveOnDevice(options.userId, readOutbox(options.userId))
      requestSyncReload()
    }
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
  // Other screens read it from there, also without a connection. Deleting a
  // list that was never sent leaves nothing in the queue, but it has to go too.
  saveOnDevice(userId, change.type === 'delete-list' ? [...queue, { ...change, id: '', at: '', attempts: 0 }] : queue)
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

/** Made on this device and unknown to the server: it cannot be asked about it. */
export function isListUnsent(listId: string) {
  return allLocalOpsSince(Infinity).some((op) => op.type === 'list' && op.listId === listId)
}

/** Seen in every list that has the product, and in the catalogue. */
function isOfProduct(op: PendingOp) {
  return op.type === 'product' || op.type === 'product-archived' || isProductEdit(op)
}

/** The theme chosen on this device that the account may not have yet. */
export function localTheme(ownerId: string) {
  const ops = ownerId === userId ? allLocalOpsSince(Date.now() - SEND_TIMEOUT_MS) : readOutbox(ownerId)
  return ops.reduce<ThemePreference | undefined>((theme, op) => (op.type === 'theme' ? op.theme : theme), undefined)
}

function classifyError(error: { message?: string; code?: string }, httpStatus: number): SendResult {
  if (httpStatus === 401) return { kind: 'auth' }
  if (isOfflineError(error) || httpStatus === 0 || httpStatus === 408 || httpStatus === 429 || httpStatus >= 500) return { kind: 'retry' }
  return { kind: 'refused' }
}

function refusedNotice(op: PendingOp) {
  if (op.type === 'product') return `No se pudo crear «${op.product.title}».`
  if (op.type === 'list') return `No se pudo crear la lista «${op.list.name}».`
  if (op.type === 'delete-list') return 'No se pudo eliminar la lista.'
  if (op.type === 'product-archived') return op.archived ? 'No se pudo archivar el producto.' : 'No se pudo recuperar el producto.'
  if (op.type === 'product-category') return 'No se pudo guardar el tipo del producto.'
  if (op.type === 'theme') return 'No se pudo guardar el tema en tu cuenta.'
  return 'Un cambio no se pudo guardar: ya no tienes acceso a la lista o el producto no existe.'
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

  if (op.type === 'product-details') {
    const { data, error, status: httpStatus } = await updateProductDetails(op.productId, op.title, op.description).abortSignal(signal)
    if (error) return classifyError(error, httpStatus)
    return data.length > 0 ? { kind: 'done' } : { kind: 'gone' }
  }

  if (op.type === 'product-archived') {
    const { data, error, status: httpStatus } = await updateProductArchived(op.productId, op.archived ? op.at : null).abortSignal(signal)
    if (error) return classifyError(error, httpStatus)
    return data.length > 0 ? { kind: 'done' } : { kind: 'gone' }
  }

  if (op.type === 'product-category') {
    const { data, error, status: httpStatus } = await updateProductCategory(op.productId, op.category).abortSignal(signal)
    if (error) return classifyError(error, httpStatus)
    return data.length > 0 ? { kind: 'done' } : { kind: 'gone' }
  }

  if (op.type === 'theme') {
    // It does not go through the data client, so it needs its own time limit.
    const timeout = new Promise<number>((resolve) => setTimeout(() => resolve(408), SEND_TIMEOUT_MS))
    const httpStatus = await Promise.race([saveTheme(op.theme).catch(() => 503), timeout])
    return httpStatus < 300 ? { kind: 'done' } : classifyError({}, httpStatus)
  }

  if (op.type === 'price') {
    // From the catalogue there is no list: it is one of the user's own products.
    const { error, status: httpStatus } = await setProductPrice(op.listId || null, op.productId, op.price).abortSignal(signal)
    return error ? classifyError(error, httpStatus) : { kind: 'done' }
  }

  if (op.type === 'list') {
    const { error, status: httpStatus } = await insertList(op.list).abortSignal(signal)
    if (error && error.code !== '23505') return classifyError(error, httpStatus)
    if (op.items.length > 0) {
      const added = await insertListItems(op.items).abortSignal(signal)
      if (added.error) {
        const failure = classifyError(added.error, added.status)
        if (failure.kind !== 'refused') return failure
        // The list itself is there: it stays, and the screens show what it has.
        setStatus({ notice: `No se pudieron copiar los productos de «${op.list.name}».` })
        return { kind: 'gone' }
      }
    }
    return { kind: 'done' }
  }

  if (op.type === 'delete-list') {
    // Read first: deleting the list removes them.
    const members = await fetchMemberIds(op.listId)
    const { error, status: httpStatus } = await deleteShoppingList(op.listId).abortSignal(signal)
    return error ? classifyError(error, httpStatus) : { kind: 'done', memberIds: members }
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
    // Changed from the list; from the catalogue there is no list to tell.
    case 'product-details':
    case 'product-category':
      return { action: 'product_details' }
    // A product is only the user's until it is added to a list, and so is a new list until it is shared.
    case 'product':
    case 'product-archived':
    case 'theme':
    case 'list':
    case 'delete-list':
    case 'lists-order':
      return null
  }
}

async function fetchMemberIds(listId: string) {
  const { data } = await fetchListShareMembers(listId)
  return ((data as { user_id?: string }[] | null) ?? []).flatMap((member) => (member.user_id ? [member.user_id] : []))
}

/** What the dashboards are told, for the changes they show. */
const DASHBOARD_ACTIONS: Partial<Record<PendingOp['type'], string>> = { list: 'created', rename: 'updated', 'delete-list': 'deleted' }

/** Has the dashboards of the members, and the user's other devices, reload. */
async function notifyMembers(listId: string, senderId: string, action: string, memberIds?: string[]) {
  const members = memberIds ?? (await fetchMemberIds(listId))
  await Promise.allSettled([senderId, ...members].map((memberId) => publishUserListsChanged(memberId, listId, action, senderId)))
}

/** Tells the other members, in order and without holding up the queue. */
function publishOp(op: PendingOp, senderId: string, { item, memberIds }: { item?: ListItem; memberIds?: string[] }) {
  const change = op.listId ? describeOp(op, item) : null
  if (change) {
    const ids = op.productId ? { item_id: op.itemId, product_id: op.productId } : {}
    const payload = { list_id: op.listId, user_id: senderId, ...ids, timestamp: new Date().toISOString(), ...change }
    publishing = publishing.then(() => publishRealtimeEvent(getListChannel(op.listId), 'list_changed', payload)).catch(() => undefined)
  }
  const action = DASHBOARD_ACTIONS[op.type]
  if (action) publishing = publishing.then(() => notifyMembers(op.listId, senderId, action, memberIds)).catch(() => undefined)
}

/** Brings what is saved on the device up to date with these changes. */
function saveOnDevice(owner: string, ops: PendingOp[]) {
  if (ops.some(isOfProduct)) updateSavedProducts(owner, (products) => applyPendingProducts(products, ops))
  if (ops.some((op) => op.type in DASHBOARD_ACTIONS || op.type === 'lists-order')) updateSavedLists(owner, (lists) => applyPendingLists(lists, ops))
  const listIds = ops.some(isProductEdit) ? savedListIds(owner) : new Set(ops.map((op) => op.listId).filter(Boolean))
  for (const listId of listIds) {
    const created = ops.find((op) => op.type === 'list' && op.listId === listId)
    const snapshot = readListSnapshot(owner, listId) ?? (created?.type === 'list' ? { list: created.list, items: [] } : null)
    if (!snapshot) continue
    const own = ops.filter((op) => op.listId === listId || isOfProduct(op))
    const list = applyPendingLists([snapshot.list], own).find((candidate) => candidate.id === listId)
    if (list) writeListSnapshot(owner, { list, items: applyPendingOps(snapshot.items, own) })
    else removeListSnapshot(owner, listId)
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
    if (result.kind === 'refused' && op.type === 'list') {
      queue = queue.filter((queued) => queued.listId !== op.listId || isProductEdit(queued))
      removeListSnapshot(owner, op.listId)
    }
    writeOutbox(owner, queue)

    if (result.kind === 'done') {
      confirmed = [...confirmed.slice(-CONFIRMED_KEPT), { op, at: Date.now() }]
      saveOnDevice(owner, [op, ...queue])
      // Without the saved item (answer lost) the others reload the whole list.
      publishOp(op, owner, result)
      // Until now the server could not say who is in it.
      if (op.type === 'list') needsReload = true
    } else {
      needsReload = true
      if (result.kind === 'refused') setStatus({ notice: refusedNotice(op) })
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
