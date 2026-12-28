export type ProductSummary = {
  id: string
  title: string
  current_price: number | null
  /** Only in the products of a list; undefined if it is not known yet. */
  description?: string | null
  /** Only of the user's own products: when they put it away. */
  archived_at?: string | null
  /** Its type, chosen by hand; without one it is worked out from the name. */
  category?: string | null
}

export type ProductRecord = ProductSummary & {
  description: string | null
  created_at: string
  updated_at: string
}

export type NewProductDraft = {
  title: string
  description: string
  price: string
}
