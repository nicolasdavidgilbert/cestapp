import type { ThemePreference } from '@/src/types/auth'
import type { ProductRecord, ProductSummary } from '@/src/types/product'
import type { ListItem, ShoppingList } from '@/src/features/dashboard/types'

/**
 * A change made on this device and not yet confirmed by the server. Values are
 * absolute ("quantity is 3", not "one more"), so sending or applying the same
 * change twice is harmless.
 */
export type ItemChange =
  /** A new product of the user's catalogue. It belongs to no list: `listId` is empty. */
  | { type: 'product'; product: ProductRecord }
  | { type: 'add'; product: ProductSummary }
  | { type: 'checked'; checked: boolean }
  | { type: 'quantity'; quantity: number }
  /** Of the product, so it changes in every list that has it. */
  | { type: 'price'; price: number }
  | { type: 'remove' }
  /** Of the product, like its price. */
  | { type: 'product-details'; title: string; description: string | null }
  /** Of the product: put away from the catalogue, or brought back. The lists that have it keep it. */
  | { type: 'product-archived'; archived: boolean }
  /** Of the product: its type chosen by hand, or null to work it out from the name. */
  | { type: 'product-category'; category: string | null }
  /** Of a list: `itemId` is the list's own id, and there is no product. */
  | { type: 'list'; list: ShoppingList; items: ListItem[] }
  | { type: 'rename'; name: string }
  | { type: 'delete-list' }
  | { type: 'order'; orderedIds: string[] }
  /** The user's own order of their lists: `listId` is empty. */
  | { type: 'lists-order'; orderedIds: string[] }
  /** Of the account: no list, item or product. */
  | { type: 'theme'; theme: ThemePreference }

/** Changes to a list or to their order, made from the dashboard. */
export type ListChange = Extract<ItemChange, { type: 'list' | 'rename' | 'lists-order' | 'delete-list' }>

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
