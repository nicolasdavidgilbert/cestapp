import { useLongPress } from '@/src/hooks/useLongPress'
import type { ListItem, ProductSummary } from '@/src/features/dashboard/types'
import { formatPrice } from '@/src/utils/productValues'

type ProductPickRowProps = {
  product: ProductSummary
  /** The product in the list, if it is already there. */
  item?: ListItem
  /** Instead of the price. */
  hint?: string
  /** Choosing several to add them together: a tap marks the product instead of adding it. */
  selecting: boolean
  selected: boolean
  onAdd: () => void
  onToggleSelected: () => void
  /** Long press: starts choosing with this one. */
  onSelect: () => void
}

const PLUS = 'M12 4.5v15m7.5-7.5h-15'
const CHECK = 'M4.5 12.75l6 6 9-13.5'

function Icon({ path }: { path: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="h-4 w-4" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d={path} />
    </svg>
  )
}

/**
 * A product to add to the list: a tap adds it, a long press starts choosing
 * several. How many of each is changed later, in the list.
 */
export function ProductPickRow({ product, item, hint, selecting, selected, onAdd, onToggleSelected, onSelect }: ProductPickRowProps) {
  const inList = Boolean(item && !item.checked)
  const longPress = useLongPress<HTMLButtonElement>(inList ? undefined : onSelect, { delay: 450, openDelay: 0 })
  const price = product.current_price === null ? 'Sin precio' : formatPrice(product.current_price)
  const status = inList ? 'Ya está en la lista' : item ? 'En el carrito' : (hint ?? price)

  const marker = inList ? (
    <span className="text-secondary"><Icon path={CHECK} /></span>
  ) : selecting ? (
    <span className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${selected ? 'border-secondary bg-secondary text-secondary-foreground' : 'border-foreground/25'}`}>
      {selected && <Icon path={CHECK} />}
    </span>
  ) : (
    <span className="text-muted-foreground"><Icon path={PLUS} /></span>
  )

  return (
    <button
      type="button"
      {...longPress}
      {...(selecting && !inList ? { role: 'checkbox', 'aria-checked': selected } : {})}
      disabled={inList}
      aria-label={selecting || inList ? product.title : `Añadir ${product.title}`}
      onClick={selecting ? onToggleSelected : onAdd}
      className={`flex w-full touch-pan-y items-center gap-3 rounded-2xl border py-3 pr-4 pl-4 text-left transition-all select-none [-webkit-touch-callout:none] enabled:active:scale-[0.99] disabled:opacity-60 ${selected ? 'border-secondary bg-secondary/15' : 'border-border bg-muted/40'}`}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold text-foreground">{product.title}</span>
        <span className="block truncate text-[11px] font-medium text-muted-foreground">{status}</span>
      </span>
      <span className="flex h-6 w-6 shrink-0 items-center justify-center">{marker}</span>
    </button>
  )
}
