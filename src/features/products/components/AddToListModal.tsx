'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AppModal, ModalHeader } from '@/src/components/organisms/AppModal'
import { InlineAlert } from '@/src/components/atoms/AsyncPageState'
import type { DashboardList } from '@/src/features/dashboard/types'
import { loadDashboardLists } from '@/src/features/dashboard/services/dashboardListsLoader'
import { reconcileLists } from '@/src/features/dashboard/services/listsService'
import { readCurrentItems } from '@/src/features/offline/services/listDownloads'
import { enqueueItemChange } from '@/src/features/offline/services/syncEngine'
import { useCachedCollection } from '@/src/hooks/useCachedCollection'
import type { ProductRecord } from '@/src/types/product'
import { LISTS_CACHE_LEGACY_KEY, LISTS_CACHE_PREFIX } from '@/src/utils/localCache'

type AddToListModalProps = {
  product: ProductRecord
  userId: string
  refreshUser: () => Promise<void>
  onClose: () => void
  onAdded: (message: string) => void
}

/** Puts a product of the catalogue in one of the lists. Mount it only while it is open. */
export function AddToListModal({ product, userId, refreshUser, onClose, onAdded }: AddToListModalProps) {
  const [busyListId, setBusyListId] = useState('')
  const { items: lists, loading, error, setError } = useCachedCollection<DashboardList>({
    userId,
    cachePrefix: LISTS_CACHE_PREFIX,
    legacyValueKey: LISTS_CACHE_LEGACY_KEY,
    minRefetchGapMs: 0,
    load: loadDashboardLists,
    reconcile: reconcileLists,
    refreshUser,
  })

  async function addTo(list: DashboardList) {
    setError('')
    setBusyListId(list.id)
    // To know whether the product is in it: then there is one more, as in the list itself.
    const items = await readCurrentItems(userId, list)
    setBusyListId('')
    if (!items) {
      setError('Esa lista no está guardada en este dispositivo. Conéctate a internet para añadirle productos.')
      return
    }

    const existing = items.find((item) => item.product_id === product.id)
    const quantity = (existing?.quantity ?? 0) + 1
    const { id, title, description, current_price } = product
    const target = { listId: list.id, itemId: existing?.id ?? crypto.randomUUID(), productId: id }
    const saved = enqueueItemChange(
      existing ? { ...target, type: 'quantity', quantity } : { ...target, type: 'add', product: { id, title, description, current_price } }
    )
    if (!saved) {
      setError('No se pudo guardar el cambio: no queda espacio en este dispositivo.')
      return
    }
    onAdded(existing ? `Ya estaba en «${list.name}»: ahora ${quantity}` : `Añadido a «${list.name}»`)
  }

  return (
    <AppModal
      open
      onClose={onClose}
      overlayClassName="items-end p-4 sm:items-center sm:p-6"
      panelClassName="flex max-h-[80dvh] w-full max-w-md flex-col overflow-hidden rounded-4xl"
    >
      <ModalHeader title="Añadir a una lista" onClose={onClose} />
      <p className="truncate px-5 pt-4 text-sm font-bold text-foreground sm:px-8">{product.title}</p>
      <div className="flex-1 space-y-2 overflow-y-auto p-5 sm:px-8">
        <InlineAlert message={error} compact />
        {lists.map((list) => (
          <button
            key={list.id}
            type="button"
            onClick={() => void addTo(list)}
            disabled={busyListId !== ''}
            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border bg-muted/40 px-4 py-3.5 text-left transition-colors hover:border-secondary/40 hover:bg-foreground/5 disabled:opacity-50"
          >
            <span className="min-w-0 truncate text-sm font-bold text-foreground">{list.name}</span>
            <span className="shrink-0 text-xs font-medium text-muted-foreground">
              {busyListId === list.id ? 'Añadiendo...' : list.access === 'shared' ? 'Compartida' : ''}
            </span>
          </button>
        ))}
        {lists.length === 0 && !error && (
          <div className="space-y-4 py-8 text-center text-sm text-muted-foreground">
            <p>{loading ? 'Cargando tus listas...' : 'Todavía no tienes listas.'}</p>
            {!loading && <Link href="/dashboard" className="font-bold text-foreground underline">Ir a mis listas</Link>}
          </div>
        )}
      </div>
    </AppModal>
  )
}
