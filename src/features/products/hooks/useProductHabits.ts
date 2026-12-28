'use client'

import { useEffect, useMemo, useState } from 'react'
import { fetchProductHabits } from '@/src/features/products/services/productsService'
import type { ProductHabit, ProductHabits } from '@/src/features/products/services/habits'
import { readHabits, writeHabits } from '@/src/features/offline/services/offlineStorage'

/** What the user usually buys: first as saved on the device, then up to date. Without it nothing fails. */
export function useProductHabits(userId?: string): ProductHabits {
  const [fetched, setFetched] = useState<{ userId: string; rows: ProductHabit[] } | null>(null)

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    void fetchProductHabits().then(({ data, error }) => {
      if (error || !Array.isArray(data) || cancelled) return
      const rows = data as ProductHabit[]
      writeHabits(userId, rows)
      setFetched({ userId, rows })
    })
    return () => {
      cancelled = true
    }
  }, [userId])

  return useMemo(() => {
    const rows = !userId ? [] : fetched?.userId === userId ? fetched.rows : (readHabits(userId) ?? [])
    return new Map(rows.map((row) => [row.product_id, row]))
  }, [fetched, userId])
}
