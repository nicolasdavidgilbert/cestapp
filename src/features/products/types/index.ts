import type { Dispatch, FormEvent, SetStateAction } from 'react'
import type { NewProductDraft, ProductRecord } from '@/src/types/product'

export type { NewProductDraft, ProductRecord } from '@/src/types/product'

export type PriceHistory = {
  id: string
  product_id: string
  price: number
  created_at: string
  created_by: string | null
}

export type ProductEditorForm = {
  title: string
  description: string
}

export type ProductRowProps = {
  product: ProductRecord
  onOpen: (product: ProductRecord) => void
  onAddToList: (product: ProductRecord) => void
  onRestore: (product: ProductRecord) => void
  /** Swipe left. */
  onArchive: (product: ProductRecord) => void
  onLongPress: (product: ProductRecord, element: HTMLElement) => void
}

export type ProductCreateModalProps = {
  open: boolean
  /** The whole catalogue, to warn about a repeated name. */
  products: ProductRecord[]
  onOpenExisting: (product: ProductRecord) => void
  newProduct: NewProductDraft
  setNewProduct: Dispatch<SetStateAction<NewProductDraft>>
  onClose: () => void
  onSubmit: (event: FormEvent) => void
}

export type ProductEditorModalProps = {
  open: boolean
  product: ProductRecord | null
  editorForm: ProductEditorForm
  setEditorForm: Dispatch<SetStateAction<ProductEditorForm>>
  priceHistory: PriceHistory[]
  /** The history could not be downloaded for lack of a connection. */
  historyOffline: boolean
  editingHistory: ProductHistoryEditMap
  setEditingHistory: Dispatch<SetStateAction<ProductHistoryEditMap>>
  newHistoryPrice: string
  setNewHistoryPrice: Dispatch<SetStateAction<string>>
  addingHistory: boolean
  savingHistoryId: string | null
  deletingHistoryId: string | null
  onClose: () => void
  onSaveProduct: () => void
  onAddToList: () => void
  onArchive: () => void
  onRestore: () => void
  onAddHistoryPrice: () => void
  onSaveHistoryEntry: (entryId: string) => void
  onDeleteHistoryEntry: (entryId: string) => void
}

export type ProductHistoryEditMap = Record<string, string>

export type ProductSort = 'recent' | 'title' | 'category' | 'cheapest' | 'dearest'

export type ProductsDerivedStateInput = {
  products: ProductRecord[]
  search: string
  sort: ProductSort
  /** The archived ones instead of those in use. */
  showArchived: boolean
}

export type ProductsDerivedState = {
  filteredProducts: ProductRecord[]
  archivedCount: number
}
