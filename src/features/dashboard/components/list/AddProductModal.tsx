'use client'

import { useMemo, useRef, useState, type ClipboardEvent, type FormEvent, type ReactNode } from 'react'
import { AppModal, ModalHeader } from '@/src/components/organisms/AppModal'
import { CategoryHeading } from '@/src/components/atoms/CategoryHeading'
import { PrimaryButton, TextInput } from '@/src/components/atoms/FormControls'
import { ProductPickRow } from '@/src/features/dashboard/components/list/ProductPickRow'
import { ShoppingTextPreview } from '@/src/features/dashboard/components/list/ShoppingTextPreview'
import { hasSeveralEntries, parseShoppingText } from '@/src/features/dashboard/services/shoppingText'
import { ProductFields } from '@/src/features/products/components/ProductFields'
import { ExistingProductNotice } from '@/src/features/products/components/ExistingProductNotice'
import { describeFrequency, habitScore, isDue, sortByHabit } from '@/src/features/products/services/habits'
import { PRODUCT_CATEGORIES, categoryOf } from '@/src/utils/productCategories'
import { findByTitle } from '@/src/utils/searchText'
import type { AddProductModalProps, ProductSummary } from '@/src/features/dashboard/types'

const MAX_DUE = 6
const MAX_USUAL = 8
/** Bought on fewer days than these, it is not a habit yet. */
const MIN_USUAL_TIMES = 2

export function AddProductModal({ open, ...props }: AddProductModalProps & { open: boolean }) {
  return (
    <AppModal
      open={open}
      onClose={props.onClose}
      panelClassName="w-full max-w-2xl h-full sm:h-auto sm:max-h-[90vh] flex flex-col rounded-none sm:rounded-[2.5rem] overflow-hidden"
    >
      <ModalHeader title="Añadir productos" subtitle="Mantén pulsado para elegir varios" onClose={props.onClose} closeButtonClassName="h-12 w-12 rounded-2xl" />
      <AddProductContent {...props} />
    </AppModal>
  )
}

/** Mounted each time the modal opens, so what it suggests stays still while adding. */
function AddProductContent({
  products,
  filteredProducts,
  items,
  habits,
  message,
  productSearch,
  setProductSearch,
  quickProductPrice,
  setQuickProductPrice,
  newProduct,
  setNewProduct,
  onClose,
  onAdd,
  onReduce,
  onAddEntries,
  onCreate,
}: AddProductModalProps) {
  const [now] = useState(() => Date.now())
  const [inListAtOpen] = useState(() => new Set(items.map((item) => item.product_id)))
  /** Added by searching or typing: shown at the top, to change how many. */
  const [recentIds, setRecentIds] = useState<string[]>([])
  /** Marked to add together, also across searches. While there are any, a tap marks. */
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const bodyRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const itemByProduct = useMemo(() => new Map(items.map((item) => [item.product_id, item])), [items])
  const productById = useMemo(() => new Map(products.map((product) => [product.id, product])), [products])
  const inUse = useMemo(() => products.filter((product) => !product.archived_at), [products])

  const { due, usual, groups } = useMemo(() => {
    const byHabit = sortByHabit(inUse, habits, now)
    const missing = byHabit.filter((product) => !inListAtOpen.has(product.id))
    const dueProducts = missing.filter((product) => isDue(habits.get(product.id), now)).slice(0, MAX_DUE)
    const dueIds = new Set(dueProducts.map((product) => product.id))
    return {
      due: dueProducts,
      usual: missing.filter((product) => !dueIds.has(product.id) && (habits.get(product.id)?.times ?? 0) >= MIN_USUAL_TIMES).slice(0, MAX_USUAL),
      groups: PRODUCT_CATEGORIES.map((category) => ({ category, products: inUse.filter((product) => categoryOf(product).id === category.id) })).filter(
        (group) => group.products.length > 0
      ),
    }
  }, [habits, inListAtOpen, inUse, now])

  const searching = productSearch.trim().length > 0
  const results = useMemo(
    () => (searching ? [...filteredProducts].sort((a, b) => habitScore(habits.get(b.id), now) - habitScore(habits.get(a.id), now)) : []),
    [filteredProducts, habits, now, searching]
  )
  const entries = useMemo(
    () => (searching && results.length === 0 ? parseShoppingText(productSearch, (title) => Boolean(findByTitle(products, title))) : []),
    [productSearch, products, results.length, searching]
  )
  const writingSeveral = entries.length > 1 || (entries.length === 1 && (entries[0].quantity > 1 || hasSeveralEntries(productSearch)))

  // Only an archived one can have the searched name and not be in the results.
  const searchedProduct = findByTitle(products, productSearch)
  const repeatedProduct = findByTitle(products, newProduct.title)

  const finishAdding = (productIds: string[]) => {
    if (productIds.length === 0) return
    setRecentIds((current) => [...productIds, ...current.filter((id) => !productIds.includes(id))])
    setProductSearch('')
    setQuickProductPrice('')
    bodyRef.current?.scrollTo({ top: 0 })
  }

  const addFromSearch = (productId: string) => {
    if (!onAdd(productId)) return
    finishAdding([productId])
    inputRef.current?.focus()
  }

  const createFromSearch = (event: FormEvent) => {
    event.preventDefault()
    const id = onCreate(productSearch, '', quickProductPrice)
    if (!id) return
    finishAdding([id])
    inputRef.current?.focus()
  }

  const selection = (productId: string) => ({
    selecting: selectedIds.length > 0,
    selected: selectedIds.includes(productId),
    onToggleSelected: () => setSelectedIds((current) => (current.includes(productId) ? current.filter((id) => id !== productId) : [...current, productId])),
    onSelect: () => setSelectedIds((current) => (current.includes(productId) ? current : [...current, productId])),
  })

  const addSelected = () => {
    finishAdding(onAddEntries(selectedIds.map((productId) => ({ productId, title: '', quantity: 1 }))))
    setSelectedIds([])
  }

  const createFromForm = (event: FormEvent) => {
    event.preventDefault()
    const id = onCreate(newProduct.title, newProduct.description, newProduct.price)
    if (!id) return
    setNewProduct({ title: '', description: '', price: '' })
    finishAdding([id])
  }

  // The field has one line: without this, a pasted list would lose its line breaks.
  const pasteList = (event: ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData('text')
    if (!text.trim().includes('\n')) return
    event.preventDefault()
    const pasted = parseShoppingText(text, (title) => Boolean(findByTitle(products, title)))
    setProductSearch(pasted.map((entry) => (entry.quantity > 1 ? `${entry.quantity} ${entry.title}` : entry.title)).join(', '))
  }

  const row = (product: ProductSummary, hint?: string) => (
    <ProductPickRow
      key={product.id}
      product={product}
      item={itemByProduct.get(product.id)}
      hint={hint}
      onAdd={() => onAdd(product.id)}
      onReduce={() => onReduce(product.id)}
      {...selection(product.id)}
    />
  )
  const recent = recentIds.flatMap((id) => (itemByProduct.has(id) ? (productById.get(id) ?? []) : []))
  const pendingCount = items.filter((item) => !item.checked).length

  return (
    <>
      <div className="border-b border-border px-5 py-4 sm:px-8">
        <div className="relative">
          <TextInput
            ref={inputRef}
            type="text"
            enterKeyHint="done"
            value={productSearch}
            onChange={(event) => setProductSearch(event.target.value)}
            onPaste={pasteList}
            placeholder="Busca o escribe varios: leche, pan…"
            aria-label="Buscar o escribir productos"
            className="pr-12 pl-4 text-base"
          />
          {productSearch && (
            <button
              type="button"
              aria-label="Borrar la búsqueda"
              onClick={() => {
                setProductSearch('')
                setQuickProductPrice('')
                inputRef.current?.focus()
              }}
              className="absolute top-1/2 right-2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="h-4 w-4" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <div ref={bodyRef} className="flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 py-5 sm:px-8">
        {results.length > 0 ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {results.map((product) => (
              <ProductPickRow
                key={product.id}
                product={product}
                item={itemByProduct.get(product.id)}
                onAdd={() => addFromSearch(product.id)}
                onReduce={() => onReduce(product.id)}
                {...selection(product.id)}
              />
            ))}
          </div>
        ) : writingSeveral ? (
          <ShoppingTextPreview entries={entries} products={products} habits={habits} now={now} onAdd={(chosen) => finishAdding(onAddEntries(chosen))} />
        ) : searchedProduct ? (
          <ExistingProductNotice product={searchedProduct} actionLabel="Añadir" onAction={() => addFromSearch(searchedProduct.id)} />
        ) : searching ? (
          <form onSubmit={createFromSearch} className="rounded-2xl border border-border bg-muted/20 p-4">
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-foreground">{productSearch.trim()}</p>
                <p className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">Nuevo producto</p>
              </div>
              <TextInput
                type="text"
                inputMode="decimal"
                value={quickProductPrice}
                onChange={(event) => setQuickProductPrice(event.target.value)}
                placeholder="Precio"
                inputSize="compact"
                className="sm:w-28"
              />
              <button type="submit" className="rounded-xl bg-foreground px-4 py-3 text-xs font-bold text-background transition-all hover:scale-[1.02] active:scale-95">
                Crear y añadir
              </button>
            </div>
          </form>
        ) : (
          <>
            {recent.length > 0 && <ProductGroup title="Añadidos ahora">{recent.map((product) => row(product))}</ProductGroup>}
            {due.length > 0 && (
              <ProductGroup title="Puede que te falte">
                {due.map((product) => row(product, describeFrequency(habits.get(product.id)!)))}
              </ProductGroup>
            )}
            {usual.length > 0 && <ProductGroup title="Tus habituales">{usual.map((product) => row(product))}</ProductGroup>}

            {products.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground italic">Aún no tienes productos. Escribe arriba lo que necesitas y se crean solos.</p>
            ) : inUse.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground italic">Todos tus productos están archivados. Busca uno por su nombre para recuperarlo.</p>
            ) : (
              <section className="space-y-3">
                <h3 className="text-[10px] font-bold tracking-[0.3em] text-secondary uppercase">Todo tu catálogo</h3>
                {groups.map(({ category, products: inCategory }) => (
                  <div key={category.id} className="space-y-2">
                    <CategoryHeading label={category.label} count={inCategory.length} />
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{inCategory.map((product) => row(product))}</div>
                  </div>
                ))}
              </section>
            )}

            <details className="rounded-2xl border border-border p-4">
              <summary className="cursor-pointer text-sm font-bold text-foreground">Crear un producto con precio y descripción</summary>
              <form onSubmit={createFromForm} className="mt-4 grid gap-4">
                <ProductFields
                  value={newProduct}
                  onChange={(field, value) => setNewProduct((current) => ({ ...current, [field]: value }))}
                  showPrice
                  showLabels={false}
                  className="sm:grid-cols-2"
                />
                {repeatedProduct && (
                  <ExistingProductNotice
                    product={repeatedProduct}
                    actionLabel="Añadir"
                    onAction={() => {
                      setNewProduct({ title: '', description: '', price: '' })
                      addFromSearch(repeatedProduct.id)
                    }}
                  />
                )}
                <PrimaryButton type="submit" disabled={!newProduct.title.trim()} tone="foreground" className="w-full">
                  {repeatedProduct ? 'Crear otro igual y añadir' : 'Crear y añadir'}
                </PrimaryButton>
              </form>
            </details>
          </>
        )}
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-border px-5 py-3 sm:px-8">
        {selectedIds.length > 0 ? (
          <>
            <button type="button" onClick={() => setSelectedIds([])} className="h-12 shrink-0 rounded-2xl px-4 text-sm font-bold text-muted-foreground transition-colors hover:text-foreground">
              Cancelar
            </button>
            <button type="button" onClick={addSelected} className="h-12 min-w-0 flex-1 truncate rounded-2xl bg-secondary px-6 text-sm font-bold text-secondary-foreground transition-transform active:scale-95">
              {selectedIds.length === 1 ? 'Añadir 1 elegido' : `Añadir ${selectedIds.length} elegidos`}
            </button>
          </>
        ) : (
          <>
            <p role="status" className="min-w-0 truncate text-xs font-medium text-muted-foreground">
              {message || (pendingCount === 1 ? '1 producto por comprar' : `${pendingCount} productos por comprar`)}
            </p>
            <button type="button" onClick={onClose} className="h-12 shrink-0 rounded-2xl bg-secondary px-8 text-sm font-bold text-secondary-foreground transition-transform active:scale-95">
              Listo
            </button>
          </>
        )}
      </div>
    </>
  )
}

function ProductGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="text-[10px] font-bold tracking-[0.3em] text-secondary uppercase">{title}</h3>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{children}</div>
    </section>
  )
}
