import type { ListItem, ProductSummary } from '@/src/features/dashboard/types'
import { formatPrice } from '@/src/utils/productValues'

type ProductPickRowProps = {
  product: ProductSummary
  /** The product in the list, if it is already there. */
  item?: ListItem
  /** Instead of the price. */
  hint?: string
  onAdd: () => void
  onReduce: () => void
}

const stepClass = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors'
const PLUS = 'M12 4.5v15m7.5-7.5h-15'
const MINUS = 'M19.5 12h-15'

function StepIcon({ path }: { path: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="h-4 w-4" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d={path} />
    </svg>
  )
}

/** A product to add to the list: tap it for one more; once in, it can also be reduced or taken out. */
export function ProductPickRow({ product, item, hint, onAdd, onReduce }: ProductPickRowProps) {
  const pending = item && !item.checked
  const price = product.current_price === null ? 'Sin precio' : formatPrice(product.current_price)

  return (
    <div className={`flex items-center gap-1 rounded-2xl border pr-1.5 transition-colors ${pending ? 'border-secondary/40 bg-secondary/10' : 'border-border bg-muted/40'}`}>
      <button type="button" onClick={onAdd} className="min-w-0 flex-1 py-3 pl-4 text-left">
        <span className="block truncate text-sm font-bold text-foreground">{product.title}</span>
        <span className="block truncate text-[11px] font-medium text-muted-foreground">{item?.checked ? 'En el carrito' : (hint ?? price)}</span>
      </button>
      {pending && (
        <>
          <button type="button" onClick={onReduce} aria-label={item.quantity > 1 ? `Quitar uno de ${product.title}` : `Quitar ${product.title} de la lista`} className={`${stepClass} text-foreground hover:bg-foreground/5`}>
            <StepIcon path={MINUS} />
          </button>
          <span className="min-w-5 text-center text-sm font-black text-foreground tabular-nums">{item.quantity}</span>
        </>
      )}
      <button type="button" onClick={onAdd} aria-label={`Añadir ${product.title}`} className={`${stepClass} ${pending ? 'text-secondary hover:bg-secondary/10' : 'text-muted-foreground hover:bg-foreground/5'}`}>
        <StepIcon path={PLUS} />
      </button>
    </div>
  )
}
