'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { CheckedListItemRow, PendingListItemRow } from '@/src/features/dashboard/components/list/ListItemRow'
import { ListItemDetailModal } from '@/src/features/dashboard/components/list/ListItemDetailModal'
import type { ListItem } from '@/src/features/dashboard/types'

function demoItem(id: string, title: string, price: number, quantity: number, checked = false): ListItem {
  return {
    id,
    list_id: 'demo',
    product_id: id,
    quantity,
    checked,
    product: { id, title, current_price: price },
  }
}

const initialItems: ListItem[] = [
  demoItem('leche', 'Leche semidesnatada', 0.95, 2),
  demoItem('huevos', 'Huevos M (docena)', 2.35, 1),
  demoItem('pasta', 'Pasta integral', 1.15, 3),
  demoItem('pan', 'Pan de molde', 1.6, 1, true),
]

/** Shown in the detail modal (long press a product); the demo never reads the backend. */
const demoDescriptions: Record<string, string> = {
  leche: 'Brik de 1 litro. La de siempre para el desayuno.',
  huevos: 'Camperos si hay; si no, los normales.',
  pasta: 'Macarrones o espirales, la marca da igual.',
  pan: 'Integral, del grande.',
}

/**
 * Landing page demo built from the same rows as the real list screen. Everything is local state.
 * The list area keeps at least its initial height, so ticking or removing products only changes
 * what is inside the card and never shifts the rest of the page.
 */
const compactInitialItems: ListItem[] = [
  demoItem('leche', 'Leche', 0.95, 2),
  demoItem('pan', 'Pan de molde', 1.6, 1, true),
]

/**
 * `compact` is the two-product version used beside the sign-in and sign-up forms. Both variants keep
 * the list area at its initial height, so using the demo never shifts the page.
 */
export function InteractiveListDemo({
  variant = 'full',
  className = '',
}: {
  variant?: 'full' | 'compact'
  className?: string
}) {
  const compact = variant === 'compact'
  const startItems = compact ? compactInitialItems : initialItems
  const [items, setItems] = useState<ListItem[]>(startItems)
  const [lastMoved, setLastMoved] = useState<string | null>(null)
  const [detail, setDetail] = useState<{ itemId: string; origin: HTMLElement } | null>(null)
  const detailItem = detail ? items.find((item) => item.id === detail.itemId) ?? null : null
  const listRef = useRef<HTMLDivElement>(null)
  const [minHeight, setMinHeight] = useState<number>()

  useLayoutEffect(() => {
    // The initial state (pending products and one in the cart) is the tallest layout of this demo.
    if (listRef.current) setMinHeight(listRef.current.offsetHeight)
  }, [])

  const uncheckedItems = items.filter((item) => !item.checked)
  const checkedItems = items.filter((item) => item.checked)
  const total = items.reduce((sum, item) => sum + (item.product?.current_price ?? 0) * item.quantity, 0)
  const checkedTotal = checkedItems.reduce((sum, item) => sum + (item.product?.current_price ?? 0) * item.quantity, 0)
  const remainingTotal = Math.max(total - checkedTotal, 0)
  const changed = items !== startItems

  function toggleChecked(target: ListItem) {
    setLastMoved(target.id)
    // Like the app: a ticked product leaves "Por comprar" and goes to the cart, and back again.
    setItems((current) => [
      ...current.filter((item) => item.id !== target.id),
      { ...target, checked: !target.checked },
    ])
  }

  function updateQuantity(target: ListItem, delta: number) {
    setItems((current) =>
      current.map((item) =>
        item.id === target.id ? { ...item, quantity: Math.max(1, item.quantity + delta) } : item,
      ),
    )
  }

  function removeItem(itemId: string) {
    setItems((current) => current.filter((item) => item.id !== itemId))
  }

  function emptyCart() {
    setItems((current) => current.filter((item) => !item.checked))
  }

  function openDetail(item: ListItem, origin: HTMLElement) {
    setDetail({ itemId: item.id, origin })
  }

  function reset() {
    setDetail(null)
    setLastMoved(null)
    setItems(startItems)
  }

  return (
    <div
      className={`relative rounded-[2.5rem] border border-border bg-muted/20 shadow-2xl backdrop-blur-2xl ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      } ${className}`}
    >
      <div
        className={`flex items-center justify-between gap-3 border-b border-border ${compact ? 'mb-3 pb-3' : 'mb-5 pb-4'}`}
      >
        <div className="min-w-0">
          <h3 className="text-sm font-bold uppercase tracking-widest text-foreground">Lista semanal</h3>
          <p className="mt-0.5 text-[10px] font-medium text-muted-foreground">Mantén pulsado un producto para ver su detalle</p>
        </div>
        <button
          type="button"
          onClick={reset}
          tabIndex={changed ? 0 : -1}
          aria-hidden={!changed}
          className={`shrink-0 rounded-lg border border-border bg-muted/20 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground transition-all hover:bg-muted/40 hover:text-foreground ${changed ? '' : 'invisible'}`}
        >
          Reiniciar
        </button>
      </div>

      <div className={`grid grid-cols-3 gap-2 ${compact ? 'mb-3' : 'mb-6'}`}>
        <div className="rounded-2xl border border-border bg-muted/20 px-3 py-2">
          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Total</p>
          <p className="text-sm font-black text-foreground">{total.toFixed(2)} <span className="text-[9px] font-bold text-secondary">EUR</span></p>
        </div>
        <div className="rounded-2xl border border-border bg-muted/20 px-3 py-2">
          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Pendiente</p>
          <p className="text-sm font-black text-foreground">{remainingTotal.toFixed(2)} <span className="text-[9px] font-bold text-secondary">EUR</span></p>
        </div>
        <div className="rounded-2xl border border-secondary/30 bg-secondary/10 px-3 py-2">
          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-secondary/80">En carrito</p>
          <p className="text-sm font-black text-foreground">{checkedTotal.toFixed(2)} <span className="text-[9px] font-bold text-secondary">EUR</span></p>
        </div>
      </div>

      <div
        ref={listRef}
        style={{ minHeight }}
        className={compact ? 'space-y-3' : 'space-y-6'}
      >
        {items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Lista vacía. Pulsa «Reiniciar» para volver a probar.</p>
        ) : null}

        {uncheckedItems.length > 0 && (
          <div className="space-y-3">
            <p className="ml-1 text-[10px] font-bold uppercase tracking-[0.3em] text-secondary">Por comprar</p>
            <div className="space-y-3">
              {uncheckedItems.map((item) => (
                <div key={item.id} className={item.id === lastMoved ? 'animate-list-item-in' : undefined}>
                  <PendingListItemRow
                    item={item}
                    updating={false}
                    onToggleChecked={toggleChecked}
                    onUpdateQuantity={updateQuantity}
                    onRemove={removeItem}
                    onLongPress={openDetail}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {checkedItems.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <p className="ml-1 text-[10px] font-bold uppercase tracking-[0.3em] text-primary/70">En el carrito</p>
              <button
                type="button"
                onClick={emptyCart}
                className="inline-flex h-8 items-center justify-center rounded-lg border border-destructive/20 bg-destructive/10 px-3 text-[10px] font-bold uppercase tracking-widest text-destructive transition-all hover:bg-destructive hover:text-destructive-foreground"
              >
                Vaciar
              </button>
            </div>
            <div className="space-y-3">
              {checkedItems.map((item) => (
                <div key={item.id} className={item.id === lastMoved ? 'animate-list-item-in' : undefined}>
                  <CheckedListItemRow item={item} updating={false} onToggleChecked={toggleChecked} onLongPress={openDetail} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {detail && detailItem && (
        <ListItemDetailModal
          key={detailItem.id}
          item={detailItem}
          origin={detail.origin}
          description={demoDescriptions[detailItem.product_id] ?? null}
          onClose={() => setDetail(null)}
        />
      )}
    </div>
  )
}
