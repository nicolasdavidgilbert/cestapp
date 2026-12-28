import { useLongPress } from '@/src/hooks/useLongPress'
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
  /** Choosing several to add them together: a tap marks the product instead of adding it. */
  selecting: boolean
  selected: boolean
  onToggleSelected: () => void
  /** Long press: starts choosing with this one. */
  onSelect: () => void
}

const stepClass = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors'
const PLUS = 'M12 4.5v15m7.5-7.5h-15'
const CHECK = 'M4.5 12.75l6 6 9-13.5'
const MINUS = 'M19.5 12h-15'

function StepIcon({ path }: { path: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="h-4 w-4" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d={path} />
    </svg>
  )
}

/**
 * A product to add to the list: tap it for one more; once in, it can also be
 * reduced or taken out. A long press starts choosing several.
 */
export function ProductPickRow({ product, item, hint, onAdd, onReduce, selecting, selected, onToggleSelected, onSelect }: ProductPickRowProps) {
  const longPress = useLongPress<HTMLDivElement>(onSelect, { delay: 450, openDelay: 0 })
  const pending = item && !item.checked
  const price = product.current_price === null ? 'Sin precio' : formatPrice(product.current_price)

  const rowClass = 'flex touch-pan-y items-center gap-1 rounded-2xl border pr-1.5 transition-all select-none [-webkit-touch-callout:none] active:scale-[0.99]'

  if (selecting) {
    const status = item?.checked ? 'En el carrito' : item ? `En la lista: ${item.quantity}` : (hint ?? price)
    return (
      <div {...longPress} className={`${rowClass} ${selected ? 'border-secondary bg-secondary/15' : 'border-border bg-muted/40'}`}>
        <button type="button" role="checkbox" aria-checked={selected} aria-label={product.title} onClick={onToggleSelected} className="flex min-w-0 flex-1 items-center gap-3 py-3 pr-2.5 pl-4 text-left">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-foreground">{product.title}</span>
            <span className="block truncate text-[11px] font-medium text-muted-foreground">{status}</span>
          </span>
          <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${selected ? 'border-secondary bg-secondary text-secondary-foreground' : 'border-foreground/25'}`}>
            {selected && <StepIcon path={CHECK} />}
          </span>
        </button>
      </div>
    )
  }

  return (
    <div {...longPress} className={`${rowClass} ${pending ? 'border-secondary/40 bg-secondary/10' : 'border-border bg-muted/40'}`}>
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
