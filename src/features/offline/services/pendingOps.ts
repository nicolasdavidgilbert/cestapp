import type { ListItem } from '@/src/features/dashboard/types'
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

/** The same as `applyPendingOps` for the catalogue: new products and prices. Safe to repeat. */
export function applyPendingProducts<T extends ProductSummary>(products: T[], ops: PendingOp[]): T[] {
  return ops.reduce((next, op) => {
    if (op.type === 'price') return applyPriceToProducts(next, op.productId, op.price)
    if (op.type !== 'product' || next.some((product) => product.id === op.productId)) return next
    // A full record, so it is valid for the catalogue and for the shorter summaries.
    return [op.product as ProductSummary as T, ...next]
  }, products)
}

/**
 * New products go before anything else: they are what matters most to keep,
 * and the rest (adding them to a list, their price) needs them to exist.
 */
export function nextPendingOp(queue: PendingOp[]): PendingOp | undefined {
  return queue.find((op) => op.type === 'product') ?? queue[0]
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
