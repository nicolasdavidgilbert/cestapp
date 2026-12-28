'use client'

import { useId } from 'react'
import { PRODUCT_CATEGORIES, categorizeProduct, categoryOf } from '@/src/utils/productCategories'

type CategoryFieldProps = {
  product: { title: string; category?: string | null }
  /** Without it, the type can only be read. Null goes back to the automatic one. */
  onChange?: (category: string | null) => void
}

const labelClass = 'text-[10px] font-bold uppercase tracking-[0.3em] text-muted-foreground'

/** The type of a product in its detail: worked out from the name until someone picks another. */
export function CategoryField({ product, onChange }: CategoryFieldProps) {
  const selectId = useId()
  const automatic = categorizeProduct(product.title)
  const current = categoryOf(product)

  if (!onChange) {
    return (
      <div className="space-y-2">
        <span className={labelClass}>Tipo</span>
        <span className="block text-sm text-foreground/85">{current.label}</span>
      </div>
    )
  }

  return (
    <div className="space-y-1 rounded-2xl border border-secondary/30 bg-secondary/5 p-3 transition-colors focus-within:border-secondary/60">
      <label htmlFor={selectId} className={labelClass}>Tipo</label>
      <select
        id={selectId}
        value={product.category ? current.id : ''}
        onChange={(event) => onChange(event.target.value || null)}
        className="block h-9 w-full bg-transparent text-base font-bold text-foreground outline-none *:bg-muted"
      >
        <option value="">{automatic.label} (automático)</option>
        {PRODUCT_CATEGORIES.map((category) => (
          <option key={category.id} value={category.id}>{category.label}</option>
        ))}
      </select>
    </div>
  )
}
