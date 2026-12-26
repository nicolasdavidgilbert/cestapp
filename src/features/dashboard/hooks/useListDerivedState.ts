'use client'

import { useMemo } from 'react'
import type { ListDerivedState, ListDerivedStateInput } from '@/src/features/dashboard/types'
import { matchesSearch } from '@/src/utils/searchText'
import { compareListItems } from '@/src/features/dashboard/services/listsService'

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
    const productsInUse = products.filter((product) => !product.archived_at)
    const filteredProducts = productsInUse.filter((product) => matchesSearch(productSearch, product.title))
    const suggestedProducts = productsInUse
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
