import type { ListItem } from '@/src/features/dashboard/types'
import type { NewPendingOp, PendingOp } from '@/src/features/offline/types'
import type { ProductSummary } from '@/src/types/product'

/** The price of a product, in every item that has it. */
export function applyPriceToItems(items: ListItem[], productId: string, price: number): ListItem[] {
  return items.map((item) =>
    item.product_id === productId && item.product ? { ...item, product: { ...item.product, current_price: price } } : item
  )
}

export function applyPriceToProducts(products: ProductSummary[], productId: string, price: number): ProductSummary[] {
  return products.map((product) => (product.id === productId ? { ...product, current_price: price } : product))
}

/** The same as `applyPendingOps` for the catalogue, where only prices can change. */
export function applyPendingPrices(products: ProductSummary[], ops: PendingOp[]): ProductSummary[] {
  return ops.reduce((next, op) => (op.type === 'price' ? applyPriceToProducts(next, op.productId, op.price) : next), products)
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
