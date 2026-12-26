'use client'

import { useId, useState, type KeyboardEvent } from 'react'

type EditableDescriptionProps = {
  description: string | null
  /** Not known yet: it is being read. */
  loading?: boolean
  /** Without it, the description can only be read. */
  onChange?: (description: string | null) => void
}

const labelClass = 'text-[10px] font-bold uppercase tracking-[0.3em] text-muted-foreground'

/**
 * The description in a detail: tap it, write, done. Like the price, it is
 * saved with the button or by tapping anywhere else. Left empty, it is removed.
 */
export function EditableDescription({ description, loading = false, onChange }: EditableDescriptionProps) {
  const inputId = useId()
  const [draft, setDraft] = useState<string | null>(null)

  const save = () => {
    if (draft === null) return
    const next = draft.trim() || null
    if (next !== description) onChange?.(next)
    setDraft(null)
  }

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return
    // Leaves the description, not the whole detail.
    event.stopPropagation()
    setDraft(null)
  }

  if (draft !== null) {
    return (
      <div className="space-y-2 rounded-2xl border border-secondary/50 bg-secondary/5 p-3">
        <label htmlFor={inputId} className={labelClass}>Descripción</label>
        <textarea
          id={inputId}
          autoFocus
          rows={3}
          maxLength={1000}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onFocus={(event) => event.target.setSelectionRange(event.target.value.length, event.target.value.length)}
          onBlur={save}
          onKeyDown={handleKeyDown}
          placeholder="Marca, tamaño o notas..."
          className="block w-full resize-none bg-transparent text-base leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/50"
        />
        <div className="flex justify-end">
          <button
            type="button"
            // The text keeps the focus, so it is not saved twice.
            onMouseDown={(event) => event.preventDefault()}
            onClick={save}
            className="h-10 rounded-xl bg-secondary px-4 text-sm font-bold text-secondary-foreground transition-transform active:scale-95"
          >
            Guardar
          </button>
        </div>
      </div>
    )
  }

  const text = description ? (
    <span className="block text-sm leading-relaxed whitespace-pre-line wrap-break-word text-foreground/85">{description}</span>
  ) : (
    <span className="block text-sm italic text-muted-foreground">Sin descripción</span>
  )

  if (loading || !onChange) {
    return (
      <div className="space-y-2">
        <span className={labelClass}>Descripción</span>
        {loading ? (
          // One text line tall, like the usual short description.
          <div className="flex h-5.5 items-center" aria-label="Cargando descripción">
            <div className="h-3 w-2/3 animate-pulse rounded-full bg-foreground/10" />
          </div>
        ) : text}
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={() => setDraft(description ?? '')}
      className="block w-full space-y-2 rounded-2xl border border-secondary/30 bg-secondary/5 p-3 text-left transition-colors hover:bg-secondary/10"
    >
      <span className={`flex items-center justify-between ${labelClass}`}>
        Descripción
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="h-3 w-3 text-secondary" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Z" />
        </svg>
      </span>
      {description ? text : <span className="block text-sm font-bold text-secondary">+ Añadir</span>}
    </button>
  )
}
