'use client'

import { useMemo } from 'react'
import type { ProductRecord, ProductsDerivedState, ProductsDerivedStateInput, ProductSort } from '@/src/features/products/types'
import { categorizeProduct } from '@/src/utils/productCategories'
import { matchesSearch } from '@/src/utils/searchText'

const byTitle = (a: ProductRecord, b: ProductRecord) => a.title.localeCompare(b.title, 'es')

/** Products without a price go last, whichever way prices are sorted. */
function byPrice(a: ProductRecord, b: ProductRecord, direction: 1 | -1) {
  if (a.current_price === null || b.current_price === null) return Number(a.current_price === null) - Number(b.current_price === null)
  return (a.current_price - b.current_price) * direction
}

const COMPARE: Record<ProductSort, (a: ProductRecord, b: ProductRecord) => number> = {
  recent: (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
  title: byTitle,
  category: (a, b) => categorizeProduct(a.title).order - categorizeProduct(b.title).order || byTitle(a, b),
  cheapest: (a, b) => byPrice(a, b, 1) || byTitle(a, b),
  dearest: (a, b) => byPrice(a, b, -1) || byTitle(a, b),
}

export function useProductsDerivedState({ products, search, sort, showArchived }: ProductsDerivedStateInput): ProductsDerivedState {
  return useMemo(() => {
    const filteredProducts = products
      .filter((product) => Boolean(product.archived_at) === showArchived && matchesSearch(search, product.title, product.description))
      .sort(COMPARE[sort])

    return { filteredProducts, archivedCount: products.filter((product) => product.archived_at).length }
  }, [products, search, showArchived, sort])
}
