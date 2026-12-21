'use client'

import { useMemo } from 'react'
import type { ListDerivedState, ListDerivedStateInput, ListItem } from '@/src/features/dashboard/types'

/**
 * Manual order first; items without a position yet (just added, before the
 * server assigns one) go last, oldest first.
 */
function compareListItems(a: ListItem, b: ListItem) {
  const positionA = a.position ?? Number.MAX_SAFE_INTEGER
  const positionB = b.position ?? Number.MAX_SAFE_INTEGER
  if (positionA !== positionB) return positionA - positionB
  return (a.created_at ?? '\uffff').localeCompare(b.created_at ?? '\uffff')
}

export function useListDerivedState({ items, products, productSearch }: ListDerivedStateInput): ListDerivedState {
  return useMemo(() => {
    const orderedItems = [...items].sort(compareListItems)
    const uncheckedItems = orderedItems.filter((item) => !item.checked)
    const checkedItems = orderedItems.filter((item) => item.checked)
    const checkedTotal = checkedItems.reduce(
      (sum, item) => sum + (item.product?.current_price || 0) * item.quantity,
      0
    )
    const total = items.reduce((sum, item) => sum + (item.product?.current_price || 0) * item.quantity, 0)
    const remainingTotal = Math.max(total - checkedTotal, 0)
    const progress = total > 0 ? (checkedTotal / total) * 100 : 0
    const normalizedProductSearch = productSearch.trim().toLowerCase()
    const filteredProducts = normalizedProductSearch
      ? products.filter((product) => product.title.toLowerCase().includes(normalizedProductSearch))
      : products
    const suggestedProducts = products
      .filter((product) => !items.some((item) => item.product_id === product.id))
      .slice(0, 3)

    return {
      uncheckedItems,
      checkedItems,
      checkedTotal,
      total,
      remainingTotal,
      progress,
      filteredProducts,
      suggestedProducts,
    }
  }, [items, productSearch, products])
}
