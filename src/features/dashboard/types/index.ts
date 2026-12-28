import type { Dispatch, FormEvent, ReactNode, SetStateAction } from 'react'
import type { NewProductDraft, ProductSummary } from '@/src/types/product'
import type { RealtimePayload } from '@/src/types/realtime'
import type { ProductHabits } from '@/src/features/products/services/habits'
import type { DragPointer } from '@/src/hooks/useSortable'

export type { NewProductDraft, ProductSummary } from '@/src/types/product'
export type { RealtimePayload } from '@/src/types/realtime'

export type ListItem = {
  id: string
  list_id: string
  product_id: string
  quantity: number
  checked: boolean
  /** Manual order within the list, shared by its members. */
  position?: number | null
  created_at?: string
  product?: ProductSummary
}

export type ShoppingList = {
  id: string
  name: string
  owner_id: string
}

export type ShoppingListShare = {
  id: string
  list_id: string
  user_id: string
  shared_email: string | null
  avatar_url: string | null
}

export type DashboardList = ShoppingList & {
  access: 'owner' | 'shared'
  role?: string
}

export type RealtimeProduct = {
  id: string
  title: string
  current_price: number | null
  category?: string | null
}

export type RealtimeListItem = {
  id: string
  list_id: string
  product_id: string
  quantity: number
  checked: boolean
  position?: number | null
  product?: RealtimeProduct
}

export type ListChangedRealtimePayload = RealtimePayload & {
  action?: string
  checked?: boolean
  item?: RealtimeListItem
  item_id?: string
  list_name?: string
  ordered_item_ids?: string[]
  price?: number
  product?: RealtimeProduct
  product_id?: string
  quantity?: number
  user_id?: string
}

export type InviteLink = {
  id: string
  list_id: string
  token: string
  created_by: string
  created_at: string
  expires_at: string | null
  revoked_at: string | null
  last_used_at: string | null
}

export type ShareByEmailResult = {
  shared_user_id: string
  shared_email: string
  already_shared: boolean
}

export type DashboardTab = 'products' | 'settings' | 'stats'
export type InviteExpiryOption = 'never' | '1d' | '7d' | '30d'

export type AcceptedInvite = {
  list_id: string
  list_name: string
  owner_id: string
  already_member: boolean
}

export type ProfileFields = {
  name: string
  avatar_url: string
}

/** Something written by hand: a product of the catalogue, or null to create it. */
export type ShoppingEntryChoice = { title: string; quantity: number; productId: string | null }

export type AddProductModalProps = {
  products: ProductSummary[]
  filteredProducts: ProductSummary[]
  items: ListItem[]
  habits: ProductHabits
  /** What just happened. */
  message: string
  productSearch: string
  setProductSearch: (value: string) => void
  quickProductPrice: string
  setQuickProductPrice: (value: string) => void
  newProduct: NewProductDraft
  setNewProduct: Dispatch<SetStateAction<NewProductDraft>>
  onClose: () => void
  /** One more. False if it could not be saved. */
  onAdd: (productId: string) => boolean
  /** One less; the last one leaves the list. */
  onReduce: (productId: string) => void
  /** The products that were added. */
  onAddEntries: (entries: ShoppingEntryChoice[]) => string[]
  /** The new product, or null if it could not be created. */
  onCreate: (title: string, description: string, price: string) => string | null
}

export type ListItemRowProps = {
  item: ListItem
  updating: boolean
  onToggleChecked: (item: ListItem) => void
  onUpdateQuantity: (item: ListItem, delta: number) => void
  onRemove: (itemId: string) => void
  onLongPress?: (item: ListItem, element: HTMLElement) => void
  /** A long press that starts moving: drag the item to a new place. */
  onLongPressDrag?: (item: ListItem, origin: DragPointer, current: DragPointer) => void
  /** Swipe right: into the cart, or back out of it. */
  onSwipeToggle?: (item: ListItem) => void
  /** Swipe left: remove the item (with undo). */
  onSwipeRemove?: (item: ListItem) => void
  dragHandle?: ReactNode
}

export type CheckedListItemRowProps = {
  item: ListItem
  updating: boolean
  onToggleChecked: (item: ListItem) => void
  onLongPress?: (item: ListItem, element: HTMLElement) => void
  /** A long press that starts moving: drag the item to a new place. */
  onLongPressDrag?: (item: ListItem, origin: DragPointer, current: DragPointer) => void
  /** Swipe right: into the cart, or back out of it. */
  onSwipeToggle?: (item: ListItem) => void
  /** Swipe left: remove the item (with undo). */
  onSwipeRemove?: (item: ListItem) => void
  dragHandle?: ReactNode
}

export type ListItemDetailModalProps = {
  item: ListItem
  /** The row the modal grows out of and shrinks back into. */
  origin: HTMLElement
  onClose: () => void
  /** Shown instead of reading the product's description from the backend. */
  description?: string | null
  /** Makes the price editable. */
  onChangePrice?: (item: ListItem, price: number) => void
  /** Makes the description editable: only for the user's own products. */
  onChangeDescription?: (item: ListItem, description: string | null) => void
  /** Makes the type editable: only for the user's own products. */
  onChangeCategory?: (item: ListItem, category: string | null) => void
  /** Shows the button to take the item out of the list. */
  onRemove?: (item: ListItem) => void
  /** Close with the usual animation, following the row if it moves. */
  dismissed?: boolean
}

export type ListRealtimeProps = {
  listId: string
  userId: string
  canManageMembers: boolean
  onListChanged: (payload: ListChangedRealtimePayload) => void
  onMembersChanged: () => void
  onInviteLinksChanged: () => void
}

export type CreateListModalProps = {
  open: boolean
  listName: string
  onListNameChange: (value: string) => void
  onClose: () => void
  onSubmit: (event: FormEvent) => void
}

export type DashboardListCardProps = {
  list: DashboardList
  /** Kept on this device: opens without a connection. */
  saved: boolean
  /** No connection and not saved: it cannot be opened now. */
  unavailable: boolean
}

export type DashboardTabDefinition = {
  id: DashboardTab
  label: string
  icon: ReactNode
}

export type InviteExpiryDefinition = {
  value: InviteExpiryOption
  label: string
  days: number | null
}

export type RealtimeEventPayload = Record<string, unknown>

export type ProfileData = Record<string, unknown>

export type ProfileFormProps = {
  email: string
  initialProfile: ProfileFields
  currentProfile: ProfileData
  onSave: (profile: ProfileData) => Promise<{ error?: string }>
}

export type DashboardListsRealtimeOptions = {
  userId?: string
  onListsChanged: () => void
}

export type ListDerivedStateInput = {
  items: ListItem[]
  products: ProductSummary[]
  productSearch: string
  habits: ProductHabits
  now: number
}

export type ListDerivedState = {
  uncheckedItems: ListItem[]
  checkedItems: ListItem[]
  checkedTotal: number
  total: number
  remainingTotal: number
  progress: number
  filteredProducts: ProductSummary[]
  suggestedProducts: ProductSummary[]
}

export type DashboardListsDerivedStateInput = {
  lists: DashboardList[]
  search: string
}

export type DashboardListsDerivedState = {
  filteredLists: DashboardList[]
}
