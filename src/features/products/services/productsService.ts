import { getSupabaseClient } from '@/src/services/supabase'
import type { ProductRecord } from '@/src/types/product'

export function fetchProductsByUser(userId: string) {
  return getSupabaseClient()
    .from('products')
    .select('*')
    .eq('created_by', userId)
    .order('updated_at', { ascending: false })
}

export function fetchProductPriceHistory(productId: string) {
  return getSupabaseClient()
    .from('price_history')
    .select('*')
    .eq('product_id', productId)
    .order('created_at', { ascending: false })
}

/** With the id made on the device, so sending it twice does not create it twice. */
export function insertProduct({ id, title, description, current_price }: ProductRecord) {
  return getSupabaseClient().from('products').insert([{ id, title, description, current_price }])
}

/** First price of a new product. It takes the product's id, for the same reason. */
export function insertStartingPrice(productId: string, price: number) {
  return getSupabaseClient().from('price_history').insert([{ id: productId, product_id: productId, price }])
}

export function updateProductDetails(productId: string, title: string, description: string | null) {
  return getSupabaseClient()
    .from('products')
    .update({ title, description, updated_at: new Date().toISOString() })
    .eq('id', productId)
    .select('id')
}

/** Not a change of the product itself, so `updated_at` stays. */
export function updateProductArchived(productId: string, archivedAt: string | null) {
  return getSupabaseClient().from('products').update({ archived_at: archivedAt }).eq('id', productId).select('id')
}

/** Null goes back to the type worked out from the name. */
export function updateProductCategory(productId: string, category: string | null) {
  return getSupabaseClient().from('products').update({ category }).eq('id', productId).select('id')
}

export function fetchProductHabits() {
  return getSupabaseClient().rpc('my_product_habits')
}

export function insertPriceHistory(productId: string, price: number, createdBy?: string) {
  return getSupabaseClient().from('price_history').insert([
    {
      product_id: productId,
      price,
      ...(createdBy ? { created_by: createdBy } : {}),
    },
  ])
}

export function updatePriceHistoryEntry(entryId: string, price: number) {
  return getSupabaseClient().from('price_history').update({ price }).eq('id', entryId)
}

export function deletePriceHistoryEntry(entryId: string) {
  return getSupabaseClient().from('price_history').delete().eq('id', entryId)
}

export function reconcileProducts(previous: ProductRecord[], incoming: ProductRecord[]) {
  const previousById = new Map(previous.map((item) => [item.id, item]))
  const reconciled = incoming.map((nextItem) => {
    const prevItem = previousById.get(nextItem.id)
    if (
      prevItem &&
      prevItem.title === nextItem.title &&
      prevItem.description === nextItem.description &&
      prevItem.current_price === nextItem.current_price &&
      (prevItem.category ?? null) === (nextItem.category ?? null) &&
      (prevItem.archived_at ?? null) === (nextItem.archived_at ?? null) &&
      prevItem.updated_at === nextItem.updated_at
    ) {
      return prevItem
    }

    return nextItem
  })

  const unchanged =
    reconciled.length === previous.length &&
    reconciled.every((item, index) => item === previous[index])

  return unchanged ? previous : reconciled
}
