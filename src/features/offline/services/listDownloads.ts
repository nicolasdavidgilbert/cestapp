import type { ListItem, ShoppingList } from '@/src/features/dashboard/types'
import type { ProductRecord, ProductSummary } from '@/src/types/product'
import { fetchProductsByUser } from '@/src/features/products/services/productsService'
import { PRODUCTS_CACHE_LEGACY_KEY, PRODUCTS_CACHE_PREFIX, writeLocalCache } from '@/src/utils/localCache'
import { fetchListItems, fetchVisibleListProducts } from '@/src/features/dashboard/services/listDetailService'
import { readListSnapshot, removeListSnapshot, savedListIds, writeListSnapshot, writeProducts } from '@/src/features/offline/services/offlineStorage'
import { applyPendingLists, applyPendingOps, applyPendingProducts } from '@/src/features/offline/services/pendingOps'
import { isReachable } from '@/src/features/offline/services/connectivity'
import { allLocalOpsSince, isListUnsent, localOpsSince } from '@/src/features/offline/services/syncEngine'

const MIN_GAP_MS = 2 * 60 * 1000
const PARALLEL = 3

let lastRun: { userId: string; key: string; at: number } | null = null

export function attachProducts(items: ListItem[], products: ProductSummary[]): ListItem[] {
  const byId = new Map(products.map((product) => [product.id, product]))
  return items.map((item) => ({ ...item, product: byId.get(item.product_id) }))
}

async function downloadList(userId: string, list: ShoppingList, isCurrent: () => boolean) {
  const startedAt = Date.now()
  const [items, products] = await Promise.all([fetchListItems(list.id), fetchVisibleListProducts(list.id)])
  if (items.error || products.error) return false
  if (!isCurrent()) return true
  const withProducts = attachProducts(items.data as ListItem[], (products.data as ProductSummary[]) ?? [])
  // Renamed or deleted here in the meantime.
  const current = applyPendingLists([list], allLocalOpsSince(startedAt)).find((candidate) => candidate.id === list.id)
  if (current) writeListSnapshot(userId, { list: current, items: applyPendingOps(withProducts, localOpsSince(list.id, startedAt)) })
  return true
}

/** The items of a list, as up to date as the connection allows; null if they are not on the device either. */
export async function readCurrentItems(userId: string, list: ShoppingList) {
  if (isReachable() && !isListUnsent(list.id)) await downloadList(userId, list, () => true)
  return readListSnapshot(userId, list.id)?.items ?? null
}

/** Keeps a copy of every list and of the catalogue on the device, so they also open without a connection. */
export async function downloadLists(userId: string, lists: ShoppingList[]) {
  const saved = new Set(savedListIds(userId))
  const key = lists.map((list) => list.id).sort().join()
  if (lastRun && lastRun.userId === userId && lastRun.key === key && Date.now() - lastRun.at < MIN_GAP_MS && lists.every((list) => saved.has(list.id))) return
  const run = { userId, key, at: Date.now() }
  lastRun = run

  const current = new Set(lists.map((list) => list.id))
  for (const listId of saved) if (!current.has(listId)) removeListSnapshot(userId, listId)

  let complete = true
  const isCurrent = () => lastRun === run
  // The server knows nothing yet of a list made here: what is on the device is all there is.
  const waiting = lists.filter((list) => !isListUnsent(list.id))
  const worker = async () => {
    for (let list = waiting.shift(); list && isCurrent(); list = waiting.shift()) {
      if (!(await downloadList(userId, list, isCurrent))) complete = false
    }
  }
  const startedAt = Date.now()
  const products = fetchProductsByUser(userId).then(({ data, error }) => {
    if (error) complete = false
    if (error || !isCurrent()) return
    const records = applyPendingProducts(data as ProductRecord[], localOpsSince(null, startedAt))
    writeLocalCache(PRODUCTS_CACHE_PREFIX + userId, records, PRODUCTS_CACHE_LEGACY_KEY)
    const summaries = records.map(({ id, title, current_price, archived_at, category }) => ({ id, title, current_price, archived_at, category }))
    writeProducts(userId, summaries.sort((a, b) => a.title.localeCompare(b.title, 'es')))
  })
  await Promise.all([products, ...Array.from({ length: PARALLEL }, worker)])
  if (!complete && isCurrent()) lastRun = null
}

/** Sign-out: stops a download in progress, which would write the lists again. */
export function cancelListDownloads() {
  lastRun = null
}
