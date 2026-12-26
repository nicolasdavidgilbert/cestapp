'use client'

import { SwipeBackdrop } from '@/src/components/atoms/SwipeBackdrop'
import type { ProductRowProps } from '@/src/features/products/types'
import { useLongPress } from '@/src/hooks/useLongPress'
import { useSwipeActions } from '@/src/hooks/useSwipeActions'
import { formatPrice } from '@/src/utils/productValues'

const archiveAction = {
  label: 'Archivar',
  tone: 'secondary' as const,
  icon: (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="h-5 w-5 shrink-0">
      <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
    </svg>
  ),
}

/** Tap to edit, long press for the detail and swipe left to archive. */
export function ProductRow({ product, onOpen, onAddToList, onRestore, onArchive, onLongPress }: ProductRowProps) {
  const swipe = useSwipeActions({ onSwipeLeft: product.archived_at ? undefined : () => onArchive(product) })
  const gestures = useLongPress<HTMLDivElement>((element) => onLongPress(product, element), { onSwipe: swipe.swipe })

  return (
    <li className="relative">
      <SwipeBackdrop offset={swipe.offset} passed={swipe.passed} left={product.archived_at ? undefined : archiveAction} />
      <div
        {...gestures}
        style={swipe.style}
        className="relative flex touch-pan-y items-center gap-1 rounded-2xl border border-border bg-muted/20 pr-2 backdrop-blur-sm transition-all select-none [-webkit-touch-callout:none] hover:border-secondary/30 hover:bg-muted/40 active:scale-[0.99]"
      >
        <button type="button" onClick={() => onOpen(product)} className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 text-left">
          <span className="min-w-0 flex-1">
            <span data-detail-morph="title" className="block truncate text-sm font-bold text-foreground">{product.title}</span>
            {product.description && <span className="block truncate text-xs font-medium text-muted-foreground">{product.description}</span>}
          </span>
          <span data-detail-morph="price" className="shrink-0 text-sm font-bold text-foreground tabular-nums">
            {product.current_price !== null ? formatPrice(product.current_price) : <span className="text-xs text-muted-foreground">Sin precio</span>}
          </span>
        </button>
        {product.archived_at ? (
          <button type="button" onClick={() => onRestore(product)} aria-label={`Recuperar ${product.title}`} className="h-11 shrink-0 rounded-xl px-3 text-xs font-bold text-primary transition-colors hover:bg-primary/10">
            Recuperar
          </button>
        ) : (
          <button type="button" onClick={() => onAddToList(product)} aria-label={`Añadir ${product.title} a una lista`} title="Añadir a una lista" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-secondary/20 hover:text-foreground">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="h-5 w-5" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
          </button>
        )}
      </div>
    </li>
  )
}
