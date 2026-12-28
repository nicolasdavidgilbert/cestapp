import type { ListItem, ShoppingList } from '@/src/features/dashboard/types'
import type { NewPendingOp, PendingOp } from '@/src/features/offline/types'
import type { ProductSummary } from '@/src/types/product'

/** The price of a product, in every item that has it. */
export function applyPriceToItems(items: ListItem[], productId: string, price: number): ListItem[] {
  return items.map((item) =>
    item.product_id === productId && item.product ? { ...item, product: { ...item.product, current_price: price } } : item
  )
}

export function applyPriceToProducts<T extends ProductSummary>(products: T[], productId: string, price: number): T[] {
  return products.map((product) => (product.id === productId ? { ...product, current_price: price } : product))
}

/** The type of a product, in every item that has it. */
export function applyCategoryToItems(items: ListItem[], productId: string, category: string | null): ListItem[] {
  return items.map((item) => (item.product_id === productId && item.product ? { ...item, product: { ...item.product, category } } : item))
}

export function applyCategoryToProducts<T extends ProductSummary>(products: T[], productId: string, category: string | null): T[] {
  return products.map((product) => (product.id === productId ? { ...product, category } : product))
}

/** Kept although the list or the item it was changed from goes away. */
export function isProductEdit(op: PendingOp) {
  return op.type === 'price' || op.type === 'product-details' || op.type === 'product-category'
}

/** The same as `applyPendingOps` for the catalogue: new products, their details and prices. Safe to repeat. */
export function applyPendingProducts<T extends ProductSummary>(products: T[], ops: PendingOp[]): T[] {
  return ops.reduce((next, op) => {
    if (op.type === 'price') return applyPriceToProducts(next, op.productId, op.price)
    if (op.type === 'product-details') {
      return next.map((product) => {
        if (product.id !== op.productId) return product
        // The summaries have no description.
        const details = 'description' in product ? { title: op.title, description: op.description, updated_at: op.at } : { title: op.title }
        return { ...product, ...details }
      })
    }
    if (op.type === 'product-archived') {
      return next.map((product) => (product.id === op.productId ? { ...product, archived_at: op.archived ? op.at : null } : product))
    }
    if (op.type === 'product-category') return applyCategoryToProducts(next, op.productId, op.category)
    if (op.type !== 'product' || next.some((product) => product.id === op.productId)) return next
    // A full record, so it is valid for the catalogue and for the shorter summaries.
    return [op.product as ProductSummary as T, ...next]
  }, products)
}

/** The same for the lists themselves: new and deleted ones, names and the user's own order. Safe to repeat. */
export function applyPendingLists<T extends ShoppingList>(lists: T[], ops: PendingOp[]): T[] {
  return ops.reduce((next, op) => {
    if (op.type === 'list') {
      // What the dashboard shows of a list also fits where less is needed.
      const created = { ...op.list, access: 'owner' } as ShoppingList as T
      return next.some((list) => list.id === op.listId) ? next : [created, ...next]
    }
    if (op.type === 'delete-list') return next.filter((list) => list.id !== op.listId)
    if (op.type === 'rename') return next.map((list) => (list.id === op.listId ? { ...list, name: op.name } : list))
    if (op.type === 'lists-order') {
      const positions = new Map(op.orderedIds.map((id, index) => [id, index]))
      // Lists without a place yet go first, as when they come from the server.
      return [...next].sort((a, b) => (positions.get(a.id) ?? -1) - (positions.get(b.id) ?? -1))
    }
    return next
  }, lists)
}

/**
 * What is sent first. New products matter most and the rest needs them. The
 * shopping itself shares one step because its own order counts: removing and
 * adding again is not adding and removing. The order of things needs them
 * there, and what cannot be undone goes last.
 */
const SEND_STEP: Record<PendingOp['type'], number> = {
  product: 1,
  list: 2,
  add: 3,
  checked: 3,
  quantity: 3,
  price: 3,
  remove: 3,
  'product-details': 4,
  'product-archived': 4,
  'product-category': 4,
  rename: 4,
  theme: 4,
  order: 5,
  'lists-order': 5,
  'delete-list': 6,
}

/** Whether `op` would fail or be lost if it went before `earlier`. */
function needs(op: PendingOp, earlier: PendingOp) {
  if (earlier.type === 'list') return op.listId === earlier.listId || op.type === 'lists-order'
  if (op.type === 'list') return op.items.some((item) => item.product_id === earlier.productId)
  if (op.type === 'delete-list') return op.listId === earlier.listId
  if (op.type === 'order') return SEND_STEP[earlier.type] === 3 && earlier.listId === op.listId
  if (op.type === 'lists-order' || op.type === 'rename' || op.type === 'theme') return false
  return earlier.productId === op.productId && (earlier.type === 'product' || earlier.listId === op.listId)
}

/** The next change to send. Those in `stuck` failed just now: they hold up only what needs them. */
export function nextPendingOp(queue: PendingOp[], stuck: ReadonlySet<string> = new Set()): PendingOp | undefined {
  const waiting: PendingOp[] = []
  for (const op of [...queue].sort((a, b) => SEND_STEP[a.type] - SEND_STEP[b.type])) {
    if (!stuck.has(op.id) && !waiting.some((earlier) => needs(op, earlier))) return op
    waiting.push(op)
  }
  return undefined
}

/** Changes as the user made them: creating a product inside a list is one, not two. */
export function countPendingChanges(queue: PendingOp[]) {
  const added = new Set(queue.filter((op) => op.type === 'add').map((op) => op.productId))
  return queue.filter((op) => op.type !== 'product' || !added.has(op.productId)).length
}

/** Shows the items as they will be once the changes reach the server. Safe to repeat. */
export function applyPendingOps(items: ListItem[], ops: PendingOp[]): ListItem[] {
  if (ops.length === 0) return items
  let next = items
  // Someone else may have added the same product: later changes then go to that item.
  const aliases = new Map<string, string>()

  for (const op of ops) {
    if (op.type === 'list') {
      // A copy of another list brings its items with it.
      const known = new Set(next.flatMap((item) => [item.id, item.product_id]))
      const missing = op.items.filter((item) => !known.has(item.id) && !known.has(item.product_id))
      if (missing.length > 0) next = [...missing, ...next]
      continue
    }
    const itemId = aliases.get(op.itemId) ?? op.itemId
    switch (op.type) {
      case 'add': {
        if (next.some((item) => item.id === itemId)) break
        const sameProduct = next.find((item) => item.product_id === op.productId)
        if (sameProduct) {
          aliases.set(op.itemId, sameProduct.id)
          break
        }
        next = [
          {
            id: itemId,
            list_id: op.listId,
            product_id: op.productId,
            quantity: 1,
            checked: false,
            created_at: op.at,
            product: op.product,
          },
          ...next,
        ]
        break
      }
      case 'checked':
        next = next.map((item) => (item.id === itemId ? { ...item, checked: op.checked } : item))
        break
      case 'quantity':
        next = next.map((item) => (item.id === itemId ? { ...item, quantity: op.quantity } : item))
        break
      case 'price':
        next = applyPriceToItems(next, op.productId, op.price)
        break
      case 'product-details':
        next = next.map((item) => (item.product_id === op.productId && item.product ? { ...item, product: { ...item.product, title: op.title, description: op.description } } : item))
        break
      case 'product-category':
        next = applyCategoryToItems(next, op.productId, op.category)
        break
      case 'order': {
        const positions = new Map(op.orderedIds.map((id, index) => [aliases.get(id) ?? id, index]))
        next = next.map((item) => (positions.has(item.id) ? { ...item, position: positions.get(item.id) } : item))
        break
      }
      case 'remove':
        next = next.filter((item) => item.id !== itemId)
        break
    }
  }
  return next
}

/**
 * Adds a change to the queue, merging it with the ones still waiting: only the
 * last value matters, and adding and removing something never sent is nothing.
 * A price is of the product: it stays although the item is removed.
 * `sendingId` is the change on its way right now; it is never touched.
 */
export function mergePendingOp(queue: PendingOp[], change: NewPendingOp, sendingId: string | null, id: string, at: string): PendingOp[] {
  const op = { ...change, id, at, attempts: 0 } as PendingOp

  if (change.type === 'delete-list') {
    const neverSent = queue.some((queued) => queued.type === 'list' && queued.listId === change.listId && queued.attempts === 0 && queued.id !== sendingId)
    // Whatever was waiting for this list no longer matters, except its products, their details and prices.
    const rest = queue.filter((queued) => queued.listId !== change.listId || isProductEdit(queued) || queued.id === sendingId)
    return neverSent ? rest : [...rest, op]
  }

  if (change.type === 'remove') {
    const neverSent = queue.some((queued) => queued.itemId === change.itemId && queued.type === 'add' && queued.attempts === 0)
    const rest = queue.filter((queued) => queued.itemId !== change.itemId || queued.type === 'price' || queued.id === sendingId)
    return neverSent ? rest : [...rest, op]
  }

  const index = queue.findIndex(
    (queued) =>
      queued.type === change.type &&
      (change.type === 'price' ? queued.productId === change.productId : queued.itemId === change.itemId) &&
      queued.id !== sendingId
  )
  if (index === -1) return [...queue, op]
  const next = [...queue]
  next[index] = op
  return next
}
