import { getCurrentAccessToken, getSupabaseClient } from '@/src/services/supabase'
import type { ListItem } from '@/src/features/dashboard/types'
import { setProductPrice } from '@/src/features/dashboard/services/listDetailService'
import { insertProduct, insertStartingPrice } from '@/src/features/products/services/productsService'
import { getListChannel, publishRealtimeEvent } from '@/src/features/dashboard/services/realtimeService'
import type { NewPendingOp, PendingOp } from '@/src/features/offline/types'
import { isOfflineError, isReachable, subscribeToConnectivity } from '@/src/features/offline/services/connectivity'
import { applyPendingOps, applyPendingProducts, countPendingChanges, mergePendingOp, nextPendingOp } from '@/src/features/offline/services/pendingOps'
import { readListSnapshot, readOutbox, restoreOutbox, savedListIds, updateSavedProducts, writeListSnapshot, writeOutbox } from '@/src/features/offline/services/offlineStorage'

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
  refreshStatus()
  void flushPendingOps()
  return true
}

/** Local changes a load that started at `since` may not include. Products and prices are shared by all the lists. */
export function localOpsSince(listId: string | null, since: number) {
  if (!userId) return []
  return [...confirmed.filter((entry) => entry.at >= since).map((entry) => entry.op), ...readOutbox(userId)].filter(
    (op) => op.listId === listId || op.type === 'price' || op.type === 'product'
  )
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

  const values = op.type === 'checked' ? { checked: op.checked } : { quantity: op.quantity }
  const { data, error, status: httpStatus } = await items().update(values).eq('id', op.itemId).select('id').abortSignal(signal)
  if (error) return classifyError(error, httpStatus)
  return data.length > 0 ? { kind: 'done' } : { kind: 'gone' }
}

/** Tells the other members, in order and without holding up the queue. */
function publishOp(op: PendingOp, senderId: string, item?: ListItem) {
  // A product is only the user's until it is added to a list.
  if (op.type === 'product') return
  const base = { list_id: op.listId, user_id: senderId, item_id: op.itemId, product_id: op.productId, timestamp: new Date().toISOString() }
  const payload =
    op.type === 'add'
      ? { ...base, action: 'item_added', item, product: op.product }
      : op.type === 'checked'
        ? { ...base, action: 'item_checked', checked: op.checked }
        : op.type === 'quantity'
          ? { ...base, action: 'item_quantity', quantity: op.quantity }
          : op.type === 'price'
            ? { ...base, action: 'product_price', price: op.price }
            : { ...base, action: 'item_removed' }
  publishing = publishing.then(() => publishRealtimeEvent(getListChannel(op.listId), 'list_changed', payload)).catch(() => undefined)
}

function applyToSnapshot(owner: string, op: PendingOp) {
  if (op.type === 'product' || op.type === 'price') updateSavedProducts(owner, (products) => applyPendingProducts(products, [op]))
  if (op.type === 'product') return
  for (const listId of op.type === 'price' ? savedListIds(owner) : [op.listId]) {
    const snapshot = readListSnapshot(owner, listId)
    if (snapshot) writeListSnapshot(owner, { ...snapshot, items: applyPendingOps(snapshot.items, [op]) })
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

  while (userId === owner && isReachable() && getCurrentAccessToken()) {
    const op = nextPendingOp(readOutbox(owner))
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
      scheduleRetry()
      break
    }

    retryCount = 0
    let queue = readOutbox(owner).filter((queued) => queued.id !== op.id)
    if (result.kind === 'moved') {
      movedItems.set(op.itemId, result.itemId)
      queue = queue.map((queued) => (queued.itemId === op.itemId ? { ...queued, itemId: result.itemId } : queued))
    }
    if (result.kind === 'refused' && op.type === 'add') queue = queue.filter((queued) => queued.itemId !== op.itemId || queued.type === 'price')
    // Nothing else of a product that could not be created can work.
    if (result.kind === 'refused' && op.type === 'product') queue = queue.filter((queued) => queued.productId !== op.productId)
    writeOutbox(owner, queue)

    if (result.kind === 'done') {
      confirmed = [...confirmed.slice(-CONFIRMED_KEPT), { op, at: Date.now() }]
      applyToSnapshot(owner, op)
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

  if (needsReload && userId === owner) requestSyncReload()
}

/** Sends the waiting changes: new products first, the rest in order. Only one run at a time, also across tabs. */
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
