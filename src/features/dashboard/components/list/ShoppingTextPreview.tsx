'use client'

import { useMemo, useState } from 'react'
import type { ShoppingEntry } from '@/src/features/dashboard/services/shoppingText'
import { sortByHabit, type ProductHabits } from '@/src/features/products/services/habits'
import type { ProductSummary, ShoppingEntryChoice } from '@/src/features/dashboard/types'
import { isSameName, wordsOf } from '@/src/utils/productCategories'
import { findByTitle } from '@/src/utils/searchText'

type ShoppingTextPreviewProps = {
  entries: ShoppingEntry[]
  products: ProductSummary[]
  habits: ProductHabits
  now: number
  onAdd: (entries: ShoppingEntryChoice[]) => void
}

/** The user's product with that name, and otherwise one that may be what they mean. */
function matchEntry(title: string, products: ProductSummary[]) {
  const same = findByTitle(products, title) ?? products.find((product) => isSameName(product.title, title))
  if (same) return { same }
  const words = wordsOf(title)
  const similar = products.find((product) => {
    if (product.archived_at) return false
    const others = wordsOf(product.title)
    const [short, long] = words.length < others.length ? [words, others] : [others, words]
    return short.length > 0 && short.every((word) => long.some((other) => isSameName(word, other)))
  })
  return { similar }
}

/** What the written text will add, before adding it. */
export function ShoppingTextPreview({ entries, products, habits, now, onAdd }: ShoppingTextPreviewProps) {
  /** Titles for which the similar product was chosen instead of a new one. */
  const [accepted, setAccepted] = useState<ReadonlySet<string>>(() => new Set())
  const matches = useMemo(() => {
    const usualFirst = sortByHabit(products, habits, now)
    return entries.map((entry) => ({ entry, ...matchEntry(entry.title, usualFirst) }))
  }, [entries, habits, now, products])

  const toggle = (title: string) =>
    setAccepted((current) => {
      const next = new Set(current)
      if (!next.delete(title)) next.add(title)
      return next
    })

  const choices = matches.map(({ entry, same, similar }) => ({ ...entry, productId: same?.id ?? (accepted.has(entry.title) ? (similar?.id ?? null) : null) }))

  return (
    <div className="space-y-4">
      <ul className="divide-y divide-border rounded-2xl border border-border bg-muted/20">
        {matches.map(({ entry, same, similar }) => {
          const chosen = same ?? (accepted.has(entry.title) ? similar : undefined)
          return (
            <li key={entry.title} className="space-y-2 px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="min-w-7 text-sm font-black text-secondary tabular-nums">{entry.quantity}×</span>
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-foreground">{chosen?.title ?? entry.title}</span>
                <span className="shrink-0 text-[11px] font-medium text-muted-foreground">{chosen ? 'De tu catálogo' : 'Nuevo'}</span>
              </div>
              {!same && similar && (
                <button
                  type="button"
                  aria-pressed={accepted.has(entry.title)}
                  onClick={() => toggle(entry.title)}
                  className="min-h-9 max-w-full truncate rounded-lg bg-secondary/10 px-3 text-xs font-bold text-secondary"
                >
                  {accepted.has(entry.title) ? `Mejor crear «${entry.title}»` : `Usar «${similar.title}»`}
                </button>
              )}
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        onClick={() => onAdd(choices)}
        className="w-full rounded-2xl bg-foreground px-6 py-4 text-sm font-bold text-background transition-transform active:scale-[0.98]"
      >
        {entries.length === 1 ? 'Añadir a la lista' : `Añadir ${entries.length} productos`}
      </button>
    </div>
  )
}
