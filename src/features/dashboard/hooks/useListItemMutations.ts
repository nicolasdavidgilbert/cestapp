'use client'

import type { Dispatch, SetStateAction } from 'react'
import type { ListItem, ShoppingEntryChoice } from '@/src/features/dashboard/types'
import type { ProductSummary } from '@/src/types/product'
import type { ItemChange } from '@/src/features/offline/types'
import { createProductRecord } from '@/src/utils/productValues'
import { applyCategoryToItems, applyCategoryToProducts, applyPriceToItems, applyPriceToProducts } from '@/src/features/offline/services/pendingOps'
import { enqueueItemChange } from '@/src/features/offline/services/syncEngine'

type UseListItemMutationsOptions = {
  listId: string
  items: ListItem[]
  products: ProductSummary[]
  setItems: Dispatch<SetStateAction<ListItem[]>>
  setProducts: Dispatch<SetStateAction<ProductSummary[]>>
  setError: Dispatch<SetStateAction<string>>
  showSuccess: (message: string) => void
}

/**
 * Changes to the items of a list. They are saved on the device and shown at
 * once, with or without a connection; the sync engine sends them, tells the
 * other members and has the list reload if the server refuses one.
 */
export function useListItemMutations({
  listId,
  items,
  products,
  setItems,
  setProducts,
  setError,
  showSuccess,
}: UseListItemMutationsOptions) {
  const saveChange = (item: Pick<ListItem, 'id' | 'product_id'>, change: ItemChange) => {
    setError('')
    const saved = enqueueItemChange({ ...change, listId, itemId: item.id, productId: item.product_id })
    if (!saved) setError('No se pudo guardar el cambio: no queda espacio en este dispositivo.')
    return saved
  }

  function setQuantity(item: ListItem, quantity: number) {
    if (!saveChange(item, { type: 'quantity', quantity })) return false
    setItems((current) => current.map((currentItem) => (currentItem.id === item.id ? { ...currentItem, quantity } : currentItem)))
    return true
  }

  function setChecked(item: ListItem, checked: boolean) {
    if (!saveChange(item, { type: 'checked', checked })) return false
    setItems((current) => current.map((currentItem) => (currentItem.id === item.id ? { ...currentItem, checked } : currentItem)))
    return true
  }

  function deleteItem(item: ListItem) {
    if (!saveChange(item, { type: 'remove' })) return false
    setItems((current) => current.filter((currentItem) => currentItem.id !== item.id))
    return true
  }

  /** One more of a product, or as many as said. In the cart already, it goes back to be bought again. */
  function addExistingProduct(productId: string, quantity?: number) {
    const existingItem = items.find((item) => item.product_id === productId)
    if (existingItem?.checked) {
      return setChecked(existingItem, false) && (quantity === undefined || quantity === existingItem.quantity || setQuantity(existingItem, quantity))
    }
    if (existingItem) return setQuantity(existingItem, existingItem.quantity + (quantity ?? 1))

    const known = products.find((candidate) => candidate.id === productId)
    if (!known) return false
    if (known.archived_at && !restoreProduct(productId)) return false
    return addNewItem({ id: known.id, title: known.title, current_price: known.current_price, category: known.category }, quantity)
  }

  function reduceProduct(productId: string) {
    const item = items.find((candidate) => candidate.product_id === productId)
    if (!item) return
    if (item.quantity > 1) setQuantity(item, item.quantity - 1)
    else deleteItem(item)
  }

  /** Several at once. Returns the products that were added. */
  function addEntries(entries: ShoppingEntryChoice[]) {
    const added = entries.flatMap(({ title, quantity, productId }) => {
      if (productId) return addExistingProduct(productId, quantity) ? [productId] : []
      return createProduct(title, null, null, quantity) ?? []
    })
    if (added.length > 0) showSuccess(added.length === 1 ? 'Producto añadido' : `${added.length} productos añadidos`)
    return added
  }

  /** Adding an archived product to a list brings it back to the catalogue. */
  function restoreProduct(productId: string) {
    if (!enqueueItemChange({ type: 'product-archived', archived: false, listId: '', itemId: productId, productId })) {
      setError('No se pudo guardar el cambio: no queda espacio en este dispositivo.')
      return false
    }
    setProducts((current) => current.map((product) => (product.id === productId ? { ...product, archived_at: null } : product)))
    return true
  }

  function addNewItem(product: ProductSummary, quantity = 1) {
    const item: ListItem = {
      id: crypto.randomUUID(),
      list_id: listId,
      product_id: product.id,
      quantity,
      checked: false,
      created_at: new Date().toISOString(),
      product,
    }
    if (!saveChange(item, { type: 'add', product })) return false
    if (quantity > 1) saveChange(item, { type: 'quantity', quantity })
    setItems((current) => [item, ...current])
    return true
  }

  /** Creates the product, which is sent before anything else, and adds it to the list. Null if it could not be saved. */
  function createProduct(title: string, description: string | null, price: number | null, quantity = 1) {
    const record = createProductRecord(title, description, price)
    setError('')
    if (!enqueueItemChange({ type: 'product', product: record, listId: '', itemId: record.id, productId: record.id })) {
      setError('No se pudo guardar el producto: no queda espacio en este dispositivo.')
      return null
    }
    const product: ProductSummary = { id: record.id, title, current_price: price }
    setProducts((current) => [product, ...current])
    addNewItem(product, quantity)
    return record.id
  }

  function toggleChecked(item: ListItem) {
    setChecked(item, !item.checked)
  }

  function updateQuantity(item: ListItem, delta: number) {
    const quantity = item.quantity + delta
    if (quantity >= 1) {
      setQuantity(item, quantity)
      return
    }
    if (window.confirm(`¿Quitar ${item.product?.title || 'este producto'} de la lista?`)) deleteItem(item)
  }

  function updatePrice(item: ListItem, price: number) {
    if (price === item.product?.current_price) return
    if (!saveChange(item, { type: 'price', price })) return
    setItems((current) => applyPriceToItems(current, item.product_id, price))
    setProducts((current) => applyPriceToProducts(current, item.product_id, price))
  }

  /** Of the product, so it changes in every list that has it. Only its creator can. */
  function updateDescription(item: ListItem, description: string | null) {
    if (!item.product) return
    const { product_id: productId, product: { title } } = item
    // Kept under the product, not the item: it stays although the item is removed.
    if (!saveChange({ id: productId, product_id: productId }, { type: 'product-details', title, description })) return
    setItems((current) => current.map((currentItem) =>
      currentItem.product_id === productId && currentItem.product ? { ...currentItem, product: { ...currentItem.product, description } } : currentItem
    ))
  }

  /** Of the product, like its description. Null goes back to the type worked out from the name. */
  function updateCategory(item: ListItem, category: string | null) {
    const { product_id: productId } = item
    if (!saveChange({ id: productId, product_id: productId }, { type: 'product-category', category })) return
    setItems((current) => applyCategoryToItems(current, productId, category))
    setProducts((current) => applyCategoryToProducts(current, productId, category))
  }

  /** `confirm: false` when the user already had a chance to undo (a swipe). */
  function removeItem(itemId: string, { confirm = true }: { confirm?: boolean } = {}) {
    const item = items.find((candidate) => candidate.id === itemId)
    if (!item) return
    if (confirm && !window.confirm(`¿Quitar ${item.product?.title || 'este producto'} de la lista?`)) return
    deleteItem(item)
  }

  function removeCheckedItems() {
    const itemsToRemove = items.filter((item) => item.checked)
    if (itemsToRemove.length === 0) return

    const confirmMessage = itemsToRemove.length === 1
      ? '¿Eliminar el producto seleccionado de la lista?'
      : `¿Eliminar los ${itemsToRemove.length} productos seleccionados de la lista?`
    if (!window.confirm(confirmMessage)) return

    if (itemsToRemove.every(deleteItem)) {
      showSuccess(itemsToRemove.length === 1 ? 'Producto eliminado' : 'Productos eliminados')
    }
  }

  return {
    addEntries,
    addExistingProduct,
    reduceProduct,
    setChecked,
    updateCategory,
    createProduct,
    removeCheckedItems,
    removeItem,
    toggleChecked,
    updateDescription,
    updatePrice,
    updateQuantity,
  }
}
