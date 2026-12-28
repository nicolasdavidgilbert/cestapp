'use client'

import { Fragment, useState, useCallback, useEffect, useMemo, useRef } from 'react'
import { useRouter } from 'next/navigation'
import MobileDashboardNav from '@/src/layout/MobileDashboardNav'
import { ProductCreateModal } from '@/src/features/products/components/ProductCreateModal'
import { ProductDetailModal } from '@/src/features/products/components/ProductDetailModal'
import { ProductEditorModal } from '@/src/features/products/components/ProductEditorModal'
import { ProductRow } from '@/src/features/products/components/ProductRow'
import { AddToListModal } from '@/src/features/products/components/AddToListModal'
import { Toast } from '@/src/components/atoms/Toast'
import { UndoToast } from '@/src/components/atoms/UndoToast'
import { useTimedValue } from '@/src/hooks/useTimedValue'
import { useUndoToast } from '@/src/hooks/useUndoToast'
import { FloatingActionButton } from '@/src/components/atoms/FloatingActionButton'
import { EmptyState, InlineAlert, ProtectedPageLoader } from '@/src/components/atoms/AsyncPageState'
import { CollectionPageHeader } from '@/src/components/organisms/CollectionPageHeader'
import type { PriceHistory, ProductHistoryEditMap, ProductSort } from '@/src/features/products/types'
import type { ProductRecord } from '@/src/types/product'
import type { CollectionLoadResult } from '@/src/types/collection'
import { isAuthErrorMessage } from '@/src/utils/authErrors'
import { deletePriceHistoryEntry, fetchProductPriceHistory, fetchProductsByUser, insertPriceHistory, reconcileProducts, updatePriceHistoryEntry } from '@/src/features/products/services/productsService'
import type { ItemChange } from '@/src/features/offline/types'
import { isOfflineError } from '@/src/features/offline/services/connectivity'
import { useSyncStatus } from '@/src/features/offline/hooks/useSyncStatus'
import { applyPendingProducts } from '@/src/features/offline/services/pendingOps'
import { enqueueItemChange, localOpsSince, subscribeToSyncReload } from '@/src/features/offline/services/syncEngine'
import { useProductsDerivedState } from '@/src/features/products/hooks/useProductsDerivedState'
import { useCachedCollection } from '@/src/hooks/useCachedCollection'
import { CategoryHeading } from '@/src/components/atoms/CategoryHeading'
import { categoryOf, countByCategory } from '@/src/utils/productCategories'
import { PRODUCTS_CACHE_LEGACY_KEY, PRODUCTS_CACHE_PREFIX } from '@/src/utils/localCache'
import { useProtectedUser } from '@/src/hooks/useProtectedUser'
import { createProductRecord, parseOptionalPrice, parseRequiredPrice, parseShoppingPrice } from '@/src/utils/productValues'

const PRODUCTS_MIN_REFETCH_GAP_MS = 8 * 1000
const SORT_STORAGE_KEY = 'catalog_sort'
const SORT_OPTIONS: { value: ProductSort; label: string }[] = [
  { value: 'recent', label: 'Últimos cambios' },
  { value: 'title', label: 'Nombre (A-Z)' },
  { value: 'category', label: 'Por tipo' },
  { value: 'cheapest', label: 'Más baratos primero' },
  { value: 'dearest', label: 'Más caros primero' },
]

function readSavedSort(): ProductSort {
  try {
    const saved = localStorage.getItem(SORT_STORAGE_KEY)
    return SORT_OPTIONS.find((option) => option.value === saved)?.value ?? 'recent'
  } catch {
    return 'recent'
  }
}

export default function ProductsPage() {
  const router = useRouter()
  const { user, loading: authLoading, refreshUser } = useProtectedUser()
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<ProductSort>(readSavedSort)
  const [archivedView, setArchivedView] = useState(false)
  const [addToListProduct, setAddToListProduct] = useState<ProductRecord | null>(null)
  const { value: successMessage, show: showSuccess } = useTimedValue('', 2400)
  const undoToast = useUndoToast()
  // Detail opened with a long press on a row, which it grows out of.
  const [detail, setDetail] = useState<{ productId: string; origin: HTMLElement; dismissed?: boolean } | null>(null)
  const afterDetailRef = useRef<(() => void) | null>(null)
  const closeDetail = useCallback(() => {
    setDetail(null)
    const next = afterDetailRef.current
    afterDetailRef.current = null
    next?.()
  }, [])
  /** Closes the detail, back into its row, and then goes on. */
  const leaveDetail = (next: () => void) => {
    afterDetailRef.current = next
    setDetail((current) => current && { ...current, dismissed: true })
  }
  const [newProduct, setNewProduct] = useState({ title: '', description: '', price: '' })
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<ProductRecord | null>(null)
  const [showEditor, setShowEditor] = useState(false)
  const [editorForm, setEditorForm] = useState({ title: '', description: '' })
  const [priceHistory, setPriceHistory] = useState<PriceHistory[]>([])
  const [editingHistory, setEditingHistory] = useState<ProductHistoryEditMap>({})
  const [newHistoryPrice, setNewHistoryPrice] = useState('')
  const [savingHistoryId, setSavingHistoryId] = useState<string | null>(null)
  const [deletingHistoryId, setDeletingHistoryId] = useState<string | null>(null)
  const [addingHistory, setAddingHistory] = useState(false)
  const fetchProductCollection = useCallback(async (userId: string): Promise<CollectionLoadResult<ProductRecord>> => {
    const startedAt = Date.now()
    const { data, error } = await fetchProductsByUser(userId)
    return { data: data ? applyPendingProducts(data as ProductRecord[], localOpsSince(null, startedAt)) : undefined, error: error || undefined }
  }, [])

  const {
    items: products,
    setItems: setProducts,
    loading,
    error,
    setError,
  } = useCachedCollection<ProductRecord>({
    userId: user?.id,
    cachePrefix: PRODUCTS_CACHE_PREFIX,
    legacyValueKey: PRODUCTS_CACHE_LEGACY_KEY,
    minRefetchGapMs: PRODUCTS_MIN_REFETCH_GAP_MS,
    load: fetchProductCollection,
    reconcile: reconcileProducts,
    refreshUser,
  })

  // Products and prices saved on this device, also from a list, and not sent yet.
  useEffect(() => {
    if (!user?.id) return
    const showLocal = () => setProducts((current) => applyPendingProducts(current, localOpsSince(null, Infinity)))
    showLocal()
    return subscribeToSyncReload(showLocal)
  }, [setProducts, user?.id])

  const [historyOffline, setHistoryOffline] = useState(false)
  const loadHistory = useCallback(async (productId: string) => {
    const { data, error } = await fetchProductPriceHistory(productId)

    setHistoryOffline(Boolean(error && isOfflineError(error)))
    if (error) {
      if (!isOfflineError(error)) setError(error.message)
      setPriceHistory([])
      setEditingHistory({})
      return
    }

    const history = data || []
    setPriceHistory(history)
    setEditingHistory(
      history.reduce<ProductHistoryEditMap>((acc, item) => {
        acc[item.id] = String(item.price)
        return acc
      }, {})
    )
  }, [setError])

  // When it opens, and again once a price registered here has reached the server.
  const { pending } = useSyncStatus()
  const allSent = pending === 0
  const selectedProductId = selectedProduct?.id
  const historyOfRef = useRef('')
  useEffect(() => {
    if (!selectedProductId) {
      historyOfRef.current = ''
      return
    }
    if (!allSent && historyOfRef.current === selectedProductId) return
    historyOfRef.current = selectedProductId
    queueMicrotask(() => void loadHistory(selectedProductId))
  }, [allSent, loadHistory, selectedProductId])

  /** Saves a change of a product on the device and shows it at once. */
  function saveProductChange(product: ProductRecord, change: Extract<ItemChange, { type: 'product-details' | 'price' | 'product-category' }>) {
    setError('')
    if (!enqueueItemChange({ ...change, listId: '', itemId: product.id, productId: product.id })) {
      setError('No se pudo guardar el cambio: no queda espacio en este dispositivo.')
      return
    }
    const changes = localOpsSince(null, Infinity)
    setSelectedProduct((current) => current && applyPendingProducts([current], changes.filter((op) => op.productId === current.id))[0])
    setProducts((current) => applyPendingProducts(current, changes))
  }

  function createProduct(e: React.FormEvent) {
    e.preventDefault()
    const title = newProduct.title.trim()
    if (!title || !user) return

    const price = parseOptionalPrice(newProduct.price)
    if (price === undefined) {
      setError('Introduce un precio válido.')
      return
    }

    const product = createProductRecord(title, newProduct.description.trim() || null, price)
    setError('')
    if (!enqueueItemChange({ type: 'product', product, listId: '', itemId: product.id, productId: product.id })) {
      setError('No se pudo guardar el producto: no queda espacio en este dispositivo.')
      return
    }
    setProducts((previous) => [product, ...previous])
    setNewProduct({ title: '', description: '', price: '' })
    setShowCreateModal(false)
  }

  function openProductEditor(product: ProductRecord) {
    setError('')
    setSelectedProduct(product)
    setEditorForm({
      title: product.title,
      description: product.description || '',
    })
    setNewHistoryPrice(product.current_price !== null ? String(product.current_price) : '')
    setShowEditor(true)
  }

  function saveProductChanges() {
    const title = editorForm.title.trim()
    if (!title || !selectedProduct) return
    saveProductChange(selectedProduct, { type: 'product-details', title, description: editorForm.description.trim() || null })
  }

  async function addNewHistoryPrice() {
    if (!selectedProduct || !user) return
    const parsedPrice = parseShoppingPrice(newHistoryPrice)
    if (parsedPrice === undefined) return
    if (parsedPrice !== selectedProduct.current_price) {
      saveProductChange(selectedProduct, { type: 'price', price: parsedPrice })
      return
    }

    // The same price again: only a new date in the history.
    setAddingHistory(true)
    setError('')

    const insertHistory = () => insertPriceHistory(selectedProduct.id, parsedPrice, user.id)

    let { error: historyError } = await insertHistory()
    if (historyError && isAuthErrorMessage(historyError.message)) {
      await refreshUser()
      ;({ error: historyError } = await insertHistory())
    }

    if (historyError) {
      setAddingHistory(false)
      if (isAuthErrorMessage(historyError.message)) {
        setError('Tu sesión expiró. Inicia sesión de nuevo para actualizar precios.')
        router.push('/sign-in?redirect=/products')
        return
      }
      setError(historyError.message)
      return
    }

    await loadHistory(selectedProduct.id)
    setAddingHistory(false)
  }

  async function saveHistoryEntry(entryId: string) {
    if (!selectedProduct) return
    const rawValue = editingHistory[entryId] ?? ''
    const parsedPrice = parseRequiredPrice(rawValue)
    if (parsedPrice === undefined) return

    setSavingHistoryId(entryId)
    setError('')

    const { error } = await updatePriceHistoryEntry(entryId, parsedPrice)

    if (error) {
      setError(error.message)
      setSavingHistoryId(null)
      return
    }

    await loadHistory(selectedProduct.id)
    setSavingHistoryId(null)
  }

  async function deleteHistoryEntry(entryId: string) {
    if (!selectedProduct) return

    setDeletingHistoryId(entryId)
    setError('')

    const { error } = await deletePriceHistoryEntry(entryId)

    if (error) {
      setError(error.message)
      setDeletingHistoryId(null)
      return
    }

    await loadHistory(selectedProduct.id)
    setDeletingHistoryId(null)
  }

  function changeSort(value: ProductSort) {
    setSort(value)
    try {
      localStorage.setItem(SORT_STORAGE_KEY, value)
    } catch {
      // It is only kept until the page is closed.
    }
  }

  function setArchived(product: ProductRecord, archived: boolean) {
    setError('')
    if (!enqueueItemChange({ type: 'product-archived', archived, listId: '', itemId: product.id, productId: product.id })) {
      setError('No se pudo guardar el cambio: no queda espacio en este dispositivo.')
      return false
    }
    setProducts((current) => applyPendingProducts(current, localOpsSince(null, Infinity)))
    return true
  }

  function archiveProduct(product: ProductRecord) {
    if (!setArchived(product, true)) return
    closeEditor()
    undoToast.show(`${product.title} archivado`, { onUndo: () => void setArchived(product, false) })
  }

  function restoreProduct(product: ProductRecord) {
    // The undo of having archived it would no longer make sense.
    undoToast.dismiss()
    if (!setArchived(product, false)) return
    closeEditor()
    showSuccess('Producto recuperado')
  }

  function openAddToList(product: ProductRecord) {
    closeEditor()
    setAddToListProduct(product)
  }

  function openExistingProduct(product: ProductRecord) {
    setShowCreateModal(false)
    setNewProduct({ title: '', description: '', price: '' })
    openProductEditor(product)
  }

  function closeEditor() {
    setShowEditor(false)
    setSelectedProduct(null)
    setPriceHistory([])
    setEditingHistory({})
    setNewHistoryPrice('')
  }

  // With none left archived there is nothing to go back from.
  const showArchived = archivedView && products.some((product) => product.archived_at)
  const { filteredProducts, archivedCount } = useProductsDerivedState({ products, search, sort, showArchived })
  const categoryCounts = useMemo(() => countByCategory(filteredProducts), [filteredProducts])
  const allArchived = !showArchived && archivedCount > 0 && archivedCount === products.length

  const detailProduct = detail && products.find((product) => product.id === detail.productId)

  if (authLoading || !user) {
    return <ProtectedPageLoader label="Sincronizando productos" />
  }

  return (
    <>
      <main className="min-h-safe-screen w-full px-4 sm:px-6 py-8 pb-40">
        <div className="mx-auto w-full max-w-4xl space-y-6">
          <CollectionPageHeader
            title="Catálogo"
            subtitle="Gestiona productos, descripciones y precios."
            search={search}
            searchPlaceholder="Busca por nombre o descripción..."
            onSearchChange={setSearch}
            onCreate={() => setShowCreateModal(true)}
          />

          <InlineAlert message={error} />

          {products.length > 0 && (
            <div className="flex items-center justify-between gap-3">
              <select
                value={sort}
                onChange={(event) => changeSort(event.target.value as ProductSort)}
                aria-label="Ordenar productos"
                className="h-11 min-w-0 rounded-xl border border-border bg-muted px-3 text-xs font-bold text-foreground outline-none focus:border-secondary/50"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
              {archivedCount > 0 && (
                <button
                  type="button"
                  aria-pressed={showArchived}
                  onClick={() => setArchivedView(!showArchived)}
                  className={`h-11 shrink-0 rounded-xl border px-4 text-xs font-bold transition-colors ${showArchived ? 'border-foreground bg-foreground text-background' : 'border-border text-muted-foreground hover:text-foreground'}`}
                >
                  Archivados ({archivedCount})
                </button>
              )}
            </div>
          )}

          {loading && products.length === 0 ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-2xl border border-border bg-muted/40" />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <EmptyState
              icon={
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor" className="w-12 h-12">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5m6 4.125l2.25 2.25m0 0l2.25-2.25M12 13.875V7.5M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
                </svg>
              }
              title={products.length === 0 ? 'Catálogo vacío' : allArchived ? 'Todo archivado' : 'Sin resultados'}
              description={products.length === 0
                ? 'Tus productos creados aparecerán aquí para ser reutilizados en cualquier lista.'
                : allArchived
                  ? 'Pulsa «Archivados» para recuperar alguno.'
                  : 'Prueba con otros términos de búsqueda.'}
              actionLabel={products.length === 0 ? 'Crear mi primer producto' : undefined}
              onAction={products.length === 0 ? () => setShowCreateModal(true) : undefined}
            />
          ) : (
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {filteredProducts.map((product, index) => {
                const category = categoryOf(product)
                const startsCategory = sort === 'category' && (index === 0 || categoryOf(filteredProducts[index - 1]).id !== category.id)
                return (
                  <Fragment key={product.id}>
                    {startsCategory && (
                      <li className="col-span-full">
                        <CategoryHeading label={category.label} count={categoryCounts.get(category.id) ?? 0} />
                      </li>
                    )}
                    <ProductRow
                      product={product}
                      onOpen={openProductEditor}
                      onAddToList={setAddToListProduct}
                      onRestore={restoreProduct}
                      onArchive={archiveProduct}
                      onLongPress={(pressed, origin) => setDetail({ productId: pressed.id, origin })}
                    />
                  </Fragment>
                )
              })}
            </ul>
          )}
        </div>
      </main>

      <FloatingActionButton
        visible={!showCreateModal && !undoToast.entry}
        ariaLabel="Crear producto nuevo"
        onClick={() => setShowCreateModal(true)}
        className="bottom-[calc(var(--safe-bottom)+7rem)]! z-60!"
      />

      <ProductCreateModal
        open={showCreateModal}
        products={products}
        onOpenExisting={openExistingProduct}
        newProduct={newProduct}
        setNewProduct={setNewProduct}
        onClose={() => setShowCreateModal(false)}
        onSubmit={createProduct}
      />

      <ProductEditorModal
        open={showEditor}
        product={selectedProduct}
        editorForm={editorForm}
        setEditorForm={setEditorForm}
        priceHistory={priceHistory}
        historyOffline={historyOffline}
        editingHistory={editingHistory}
        setEditingHistory={setEditingHistory}
        newHistoryPrice={newHistoryPrice}
        setNewHistoryPrice={setNewHistoryPrice}
        addingHistory={addingHistory}
        savingHistoryId={savingHistoryId}
        deletingHistoryId={deletingHistoryId}
        onClose={closeEditor}
        onSaveProduct={saveProductChanges}
        onAddToList={() => selectedProduct && openAddToList(selectedProduct)}
        onArchive={() => selectedProduct && archiveProduct(selectedProduct)}
        onRestore={() => selectedProduct && restoreProduct(selectedProduct)}
        onAddHistoryPrice={() => void addNewHistoryPrice()}
        onSaveHistoryEntry={(entryId) => void saveHistoryEntry(entryId)}
        onDeleteHistoryEntry={(entryId) => void deleteHistoryEntry(entryId)}
      />

      {detail && detailProduct && (
        <ProductDetailModal
          key={detailProduct.id}
          product={detailProduct}
          origin={detail.origin}
          dismissed={detail.dismissed}
          onClose={closeDetail}
          onChangePrice={(price) => {
            if (price !== detailProduct.current_price) saveProductChange(detailProduct, { type: 'price', price })
          }}
          onChangeDescription={(description) => saveProductChange(detailProduct, { type: 'product-details', title: detailProduct.title, description })}
          onChangeCategory={(category) => saveProductChange(detailProduct, { type: 'product-category', category })}
          onAddToList={() => leaveDetail(() => openAddToList(detailProduct))}
          onEdit={() => leaveDetail(() => openProductEditor(detailProduct))}
          onArchive={() => leaveDetail(() => archiveProduct(detailProduct))}
          onRestore={() => leaveDetail(() => restoreProduct(detailProduct))}
        />
      )}

      {addToListProduct && (
        <AddToListModal
          product={addToListProduct}
          userId={user.id}
          refreshUser={refreshUser}
          onClose={() => setAddToListProduct(null)}
          onAdded={(message) => {
            setAddToListProduct(null)
            showSuccess(message)
          }}
        />
      )}

      <Toast message={successMessage} />
      <UndoToast entryId={undoToast.entry?.id} message={undoToast.entry?.message} onUndo={undoToast.undo} />

      <MobileDashboardNav />
    </>
  )
}
