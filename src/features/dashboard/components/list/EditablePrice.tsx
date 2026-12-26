'use client'

import { useId, useState, type FormEvent, type KeyboardEvent } from 'react'
import { formatPrice, parseShoppingPrice } from '@/src/utils/productValues'

type EditablePriceProps = {
  price: number | null
  onChange: (price: number) => void
  /** Name of the row's text that becomes this price when the detail opens. */
  morph?: string
}

/**
 * The price in the item's detail: tap it, type, done. It is saved on Enter,
 * with the button or by tapping anywhere else.
 */
export function EditablePrice({ price, onChange, morph }: EditablePriceProps) {
  const inputId = useId()
  const errorId = useId()
  const [draft, setDraft] = useState<string | null>(null)
  const [invalid, setInvalid] = useState(false)

  const stopEditing = () => {
    setDraft(null)
    setInvalid(false)
  }

  const save = () => {
    if (draft === null) return
    // Left empty: stays as it was.
    if (!draft.trim()) return stopEditing()
    const next = parseShoppingPrice(draft)
    if (next === undefined) {
      setInvalid(true)
      return
    }
    onChange(next)
    stopEditing()
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    save()
  }

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return
    // Leaves the price, not the whole detail.
    event.stopPropagation()
    stopEditing()
  }

  if (draft === null) {
    return (
      <div className="relative space-y-1 rounded-2xl border border-secondary/30 bg-secondary/5 p-3 transition-colors hover:bg-secondary/10">
        <dt className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          Precio
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="h-3 w-3 text-secondary" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Z" />
          </svg>
        </dt>
        <dd data-detail-morph={morph} className="text-sm font-bold text-foreground">
          <button
            type="button"
            onClick={() => setDraft(price === null ? '' : price.toFixed(2).replace('.', ','))}
            aria-label={price === null ? 'Añadir precio' : `Cambiar precio, ahora ${formatPrice(price)}`}
            className={`text-left after:absolute after:inset-0 after:rounded-2xl ${price === null ? 'text-secondary' : ''}`}
          >
            {price === null ? '+ Añadir' : formatPrice(price)}
          </button>
        </dd>
      </div>
    )
  }

  return (
    <div className="col-span-3 space-y-2 rounded-2xl border border-secondary/50 bg-secondary/5 p-3">
      <dt>
        <label htmlFor={inputId} className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          Precio por unidad
        </label>
      </dt>
      <dd>
        <form onSubmit={handleSubmit} className="flex items-center gap-3">
          <input
            id={inputId}
            autoFocus
            type="text"
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            maxLength={9}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value)
              setInvalid(false)
            }}
            onFocus={(event) => event.target.select()}
            // Still empty, it stays open: some keyboards take the focus for a moment.
            onBlur={() => {
              if (draft.trim()) save()
            }}
            onKeyDown={handleKeyDown}
            aria-invalid={invalid}
            aria-describedby={invalid ? errorId : undefined}
            placeholder="0,00"
            className="min-w-0 flex-1 bg-transparent text-2xl font-bold text-foreground outline-none placeholder:text-muted-foreground/50"
          />
          <span className="text-sm font-bold text-muted-foreground">EUR</span>
          <button
            type="submit"
            // The input keeps the focus, so it is not saved twice.
            onMouseDown={(event) => event.preventDefault()}
            className="h-10 rounded-xl bg-secondary px-4 text-sm font-bold text-secondary-foreground transition-transform active:scale-95"
          >
            Guardar
          </button>
        </form>
        {invalid && (
          <p id={errorId} role="alert" className="mt-2 text-xs font-medium text-destructive">
            Escribe un precio válido, por ejemplo 1,50.
          </p>
        )}
      </dd>
    </div>
  )
}
