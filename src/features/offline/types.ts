import type { ProductSummary } from '@/src/types/product'
import type { ListItem, ShoppingList } from '@/src/features/dashboard/types'

/**
 * A change made on this device and not yet confirmed by the server. Values are
 * absolute ("quantity is 3", not "one more"), so sending or applying the same
 * change twice is harmless.
 */
export type ItemChange =
  | { type: 'add'; product: ProductSummary }
  | { type: 'checked'; checked: boolean }
  | { type: 'quantity'; quantity: number }
  /** Of the product, so it changes in every list that has it. */
  | { type: 'price'; price: number }
  | { type: 'remove' }

export type PendingOp = ItemChange & {
  id: string
  listId: string
  itemId: string
  productId: string
  /** ISO date of the change on this device. */
  at: string
  /** Times it was sent. Once sent, the server may have it even without an answer. */
  attempts: number
}

export type NewPendingOp = ItemChange & Pick<PendingOp, 'listId' | 'itemId' | 'productId'>

export type ListSnapshot = {
  list: ShoppingList
  items: ListItem[]
}
