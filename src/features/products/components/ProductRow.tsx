import type { ProductRowProps } from '@/src/features/products/types'
import { formatPrice } from '@/src/utils/productValues'

export function ProductRow({ product, onOpen, onAddToList, onRestore }: ProductRowProps) {
  return (
    <li className="flex items-center gap-1 rounded-2xl border border-border bg-muted/20 pr-2 transition-colors hover:border-secondary/30 hover:bg-muted/40">
      <button type="button" onClick={() => onOpen(product)} className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 text-left">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold text-foreground">{product.title}</span>
          {product.description && <span className="block truncate text-xs font-medium text-muted-foreground">{product.description}</span>}
        </span>
        <span className="shrink-0 text-sm font-bold text-foreground tabular-nums">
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
    </li>
  )
}
