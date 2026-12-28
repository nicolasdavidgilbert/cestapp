import type { User } from '@/src/types/auth'
import type { ProductRecord, ProductSummary } from '@/src/types/product'
import { backUpOutbox, forgetSignedOut, isMarkedSignedOut, markSignedOut, readOutboxBackup, type StoredOutbox } from '@/src/features/offline/services/outboxBackup'
import { LISTS_CACHE_LEGACY_KEY, LISTS_CACHE_PREFIX, PRODUCTS_CACHE_LEGACY_KEY, PRODUCTS_CACHE_PREFIX, readLocalCache, writeLocalCache } from '@/src/utils/localCache'
import type { ProductHabit } from '@/src/features/products/services/habits'
import type { DashboardList } from '@/src/features/dashboard/types'
import type { ListSnapshot, PendingOp } from '@/src/features/offline/types'

const PREFIX = 'cesta_offline_v1:'
const USER_KEY = PREFIX + 'user'
// Kept by useCachedCollection, also personal data.
const COLLECTION_CACHE_PREFIXES = [LISTS_CACHE_PREFIX, PRODUCTS_CACHE_PREFIX]

const savedListsListeners = new Set<() => void>()

const outboxKey = (userId: string) => `${PREFIX}${userId}:outbox`
const productsKey = (userId: string) => `${PREFIX}${userId}:products`
const habitsKey = (userId: string) => `${PREFIX}${userId}:habits`
const listPrefix = (userId: string) => `${PREFIX}${userId}:list:`

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

function storedKeys() {
  try {
    return Object.keys(localStorage)
  } catch {
    return []
  }
}

/** The last signed-in user (no tokens), to open the app without a connection. */
export function readOfflineUser() {
  const user = read<User>(USER_KEY)
  return user?.id ? user : null
}

/** Also removes what other accounts left here, except changes they have not sent yet. */
export function saveOfflineUser(user: User) {
  const previousId = readOfflineUser()?.id
  write(USER_KEY, user)
  if (previousId === user.id) return
  forgetSignedOut(user.id)
  for (const key of storedKeys()) {
    const isPersonal = (key.startsWith(PREFIX) && key !== USER_KEY) || COLLECTION_CACHE_PREFIXES.some((prefix) => key.startsWith(prefix))
    if (isPersonal && !key.includes(user.id) && !key.endsWith(':outbox')) localStorage.removeItem(key)
  }
}

export function forgetOfflineUser() {
  try {
    localStorage.removeItem(USER_KEY)
  } catch {
    // Nothing was stored.
  }
}

/** Sign-out: nothing of this user stays on the device. */
export function clearOfflineData(userId: string) {
  markSignedOut(userId)
  removeStoredData(userId)
}

function removeStoredData(userId: string) {
  if (readOfflineUser()?.id === userId) forgetOfflineUser()
  for (const key of storedKeys()) {
    if (key.startsWith(`${PREFIX}${userId}:`) || COLLECTION_CACHE_PREFIXES.some((prefix) => key === prefix + userId)) {
      localStorage.removeItem(key)
    }
  }
}

/** On opening the app: removes again what a sign-out had removed, if it came back. */
export async function removeSignedOutData() {
  const userIds = new Set(storedKeys().flatMap((key) => key.match(/^cesta_offline_v1:([^:]+):/)?.[1] ?? []))
  const savedUserId = readOfflineUser()?.id
  if (savedUserId) userIds.add(savedUserId)
  await Promise.all([...userIds].map(async (userId) => {
    if (await isMarkedSignedOut(userId)) removeStoredData(userId)
  }))
}

function readStoredOutbox(userId: string) {
  const stored = read<StoredOutbox>(outboxKey(userId))
  return Array.isArray(stored?.ops) ? stored : { rev: 0, ops: [] }
}

export function readOutbox(userId: string) {
  return readStoredOutbox(userId).ops
}

export function writeOutbox(userId: string, ops: PendingOp[]) {
  const outbox = { rev: Math.max(Date.now(), readStoredOutbox(userId).rev + 1), ops }
  if (!write(outboxKey(userId), outbox)) return false
  backUpOutbox(userId, outbox)
  return true
}

/** Brings back changes that only reached the second copy. True if there were any. */
export async function restoreOutbox(userId: string) {
  const { rev } = readStoredOutbox(userId)
  const backup = await readOutboxBackup(userId)
  if (!backup || backup.rev <= rev) return false
  // Changes made while the copy was being read go last.
  const known = new Set(backup.ops.map((op) => op.id))
  const added = readStoredOutbox(userId).rev > rev ? readOutbox(userId).filter((op) => !known.has(op.id)) : []
  return writeOutbox(userId, [...backup.ops, ...added])
}

export function readProducts(userId: string) {
  return read<ProductSummary[]>(productsKey(userId))
}

export function readHabits(userId: string) {
  return read<ProductHabit[]>(habitsKey(userId))
}

export function writeHabits(userId: string, habits: ProductHabit[]) {
  write(habitsKey(userId), habits)
}

/** Description of one of the user's own products; undefined if it is not on the device. */
export function readProductDescription(productId: string) {
  const userId = readOfflineUser()?.id
  if (!userId) return undefined
  for (const op of readOutbox(userId).reverse()) {
    if (op.productId !== productId) continue
    if (op.type === 'product-details') return op.description
    if (op.type === 'product') return op.product.description
  }
  const products = readLocalCache<ProductRecord[]>(PRODUCTS_CACHE_PREFIX + userId, PRODUCTS_CACHE_LEGACY_KEY)
  return products?.find((product) => product.id === productId)?.description
}

export function writeProducts(userId: string, products: ProductSummary[]) {
  write(productsKey(userId), products)
}

/** Changes both saved copies of the catalogue: the products page's and the one for adding to lists. */
export function updateSavedProducts(userId: string, update: <T extends ProductSummary>(products: T[]) => T[]) {
  const summaries = readProducts(userId)
  if (summaries) writeProducts(userId, update(summaries))
  const records = readLocalCache<ProductRecord[]>(PRODUCTS_CACHE_PREFIX + userId, PRODUCTS_CACHE_LEGACY_KEY)
  if (records) writeLocalCache(PRODUCTS_CACHE_PREFIX + userId, update(records), PRODUCTS_CACHE_LEGACY_KEY)
}

export function updateSavedLists(userId: string, update: (lists: DashboardList[]) => DashboardList[]) {
  const lists = readLocalCache<DashboardList[]>(LISTS_CACHE_PREFIX + userId, LISTS_CACHE_LEGACY_KEY)
  if (lists) writeLocalCache(LISTS_CACHE_PREFIX + userId, update(lists), LISTS_CACHE_LEGACY_KEY)
}

export function readListSnapshot(userId: string, listId: string) {
  return read<ListSnapshot>(listPrefix(userId) + listId)
}

export function writeListSnapshot(userId: string, snapshot: ListSnapshot) {
  const key = listPrefix(userId) + snapshot.list.id
  const isNew = read(key) === null
  if (write(key, snapshot) && isNew) notifySavedLists()
}

export function removeListSnapshot(userId: string, listId: string) {
  try {
    localStorage.removeItem(listPrefix(userId) + listId)
    notifySavedLists()
  } catch {
    // Nothing was stored.
  }
}

function notifySavedLists() {
  for (const listener of savedListsListeners) listener()
}

export function subscribeToSavedLists(listener: () => void) {
  savedListsListeners.add(listener)
  return () => {
    savedListsListeners.delete(listener)
  }
}

export function savedListIds(userId: string) {
  const prefix = listPrefix(userId)
  return storedKeys().filter((key) => key.startsWith(prefix)).map((key) => key.slice(prefix.length))
}
