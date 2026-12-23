import type { ListItem, ShoppingList } from '@/src/features/dashboard/types'
import type { ProductRecord, ProductSummary } from '@/src/types/product'
import { fetchProductsByUser } from '@/src/features/products/services/productsService'
import { PRODUCTS_CACHE_LEGACY_KEY, PRODUCTS_CACHE_PREFIX, writeLocalCache } from '@/src/utils/localCache'
import { fetchListItems, fetchVisibleListProducts } from '@/src/features/dashboard/services/listDetailService'
import { removeListSnapshot, savedListIds, writeListSnapshot, writeProducts } from '@/src/features/offline/services/offlineStorage'
import { applyPendingOps, applyPendingProducts } from '@/src/features/offline/services/pendingOps'
import { localOpsSince } from '@/src/features/offline/services/syncEngine'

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
  writeListSnapshot(userId, { list, items: applyPendingOps(withProducts, localOpsSince(list.id, startedAt)) })
  return true
}

/** Keeps a copy of every list and of the catalogue on the device, so they also open without a connection. */
export async function downloadLists(userId: string, lists: ShoppingList[]) {
  const key = lists.map((list) => list.id).sort().join()
  if (lastRun && lastRun.userId === userId && lastRun.key === key && Date.now() - lastRun.at < MIN_GAP_MS) return
  const run = { userId, key, at: Date.now() }
  lastRun = run

  const current = new Set(lists.map((list) => list.id))
  for (const listId of savedListIds(userId)) if (!current.has(listId)) removeListSnapshot(userId, listId)

  let complete = true
  const isCurrent = () => lastRun === run
  const waiting = [...lists]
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
    const summaries = records.map(({ id, title, current_price }) => ({ id, title, current_price }))
    writeProducts(userId, summaries.sort((a, b) => a.title.localeCompare(b.title, 'es')))
  })
  await Promise.all([products, ...Array.from({ length: PARALLEL }, worker)])
  if (!complete && isCurrent()) lastRun = null
}

/** Sign-out: stops a download in progress, which would write the lists again. */
export function cancelListDownloads() {
  lastRun = null
}
