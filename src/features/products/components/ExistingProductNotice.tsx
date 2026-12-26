import type { ProductSummary } from '@/src/types/product'
import { cn } from '@/src/utils/classNames'
import { formatPrice } from '@/src/utils/productValues'

type ExistingProductNoticeProps = {
  product: ProductSummary
  actionLabel: string
  onAction: () => void
  className?: string
}

/** The name being typed is already in the catalogue. It only warns: two products may share it. */
export function ExistingProductNotice({ product, actionLabel, onAction, className }: ExistingProductNoticeProps) {
  const details = [product.current_price !== null && formatPrice(product.current_price), product.archived_at && 'archivado'].filter(Boolean).join(' · ')

  return (
    <div role="status" className={cn('flex items-center justify-between gap-3 rounded-2xl border border-secondary/40 bg-secondary/10 py-2 pr-2 pl-4', className)}>
      <p className="min-w-0 text-sm text-foreground">
        Ya tienes <strong className="wrap-break-word">{product.title}</strong>
        {details && <span className="block text-xs text-muted-foreground">{details}</span>}
      </p>
      <button type="button" onClick={onAction} className="h-11 shrink-0 rounded-xl bg-foreground px-4 text-xs font-bold text-background transition-opacity hover:opacity-90">
        {actionLabel}
      </button>
    </div>
  )
}
