'use client'

import { useEffect, useState } from 'react'
import { DetailModal } from '@/src/components/organisms/DetailModal'
import { EditablePrice } from '@/src/features/dashboard/components/list/EditablePrice'
import { fetchProductDescription } from '@/src/features/dashboard/services/listDetailService'
import { readProductDescription } from '@/src/features/offline/services/offlineStorage'
import { formatPrice } from '@/src/utils/productValues'
import { isOfflineError } from '@/src/features/offline/services/connectivity'
import { EditableDescription } from '@/src/features/products/components/EditableDescription'
import { CategoryField } from '@/src/features/products/components/CategoryField'
import type { ListItemDetailModalProps } from '@/src/features/dashboard/types'

type DescriptionState = { productId: string; description: string | null; unknown: boolean }

/** Detail view for a list item. */
export function ListItemDetailModal({ item, origin, onClose, onChangePrice, onChangeDescription, onChangeCategory, onRemove, description: providedDescription, dismissed = false }: ListItemDetailModalProps) {
  const [descriptionState, setDescriptionState] = useState<DescriptionState | null>(null)

  const productId = item.product_id
  const listId = item.list_id
  // Passed in (the landing demos) or loaded with the list; otherwise, as for a product just added, it is read now.
  const knownDescription = providedDescription ?? item.product?.description
  const fetchDescription = knownDescription === undefined
  const descriptionLoading = fetchDescription && descriptionState?.productId !== productId
  const description = fetchDescription
    ? descriptionLoading ? null : (descriptionState?.description ?? null)
    : knownDescription?.trim() || null

  const descriptionUnknown = fetchDescription && descriptionState?.unknown === true

  useEffect(() => {
    if (!fetchDescription) return
    let cancelled = false
    fetchProductDescription(listId, productId).then(({ description: current, error }) => {
      if (cancelled) return
      // Without a connection, or not sent yet: one of the user's own products is also on the device.
      const saved = current === undefined ? readProductDescription(productId) : current
      const unknown = Boolean(saved === undefined && error)
      const offline = error && isOfflineError(error)
      setDescriptionState({ productId, unknown, description: unknown && offline ? 'La descripción no está disponible sin conexión.' : saved?.trim() || null })
    })
    return () => {
      cancelled = true
    }
  }, [listId, productId, fetchDescription])

  const unitPrice = item.product?.current_price ?? null

  return (
    <DetailModal
      origin={origin}
      title={item.product?.title || 'Producto desconocido'}
      eyebrow={item.checked ? 'En el carrito' : 'Por comprar'}
      eyebrowClassName={item.checked ? 'text-primary/70' : 'text-secondary'}
      onClose={onClose}
      dismissed={dismissed}
    >
      <dl className="grid grid-cols-3 gap-3">
        {onChangePrice ? (
          <EditablePrice price={unitPrice} onChange={(price) => onChangePrice(item, price)} />
        ) : (
          <div className="space-y-1 rounded-2xl border border-border bg-foreground/2 p-3">
            <dt className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Precio</dt>
            <dd className="text-sm font-bold text-foreground">{unitPrice !== null ? formatPrice(unitPrice) : 'Sin precio'}</dd>
          </div>
        )}
        <div className="space-y-1 rounded-2xl border border-border bg-foreground/2 p-3">
          <dt className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Cantidad</dt>
          <dd className="text-sm font-bold text-foreground">{item.quantity} ud.</dd>
        </div>
        <div className="space-y-1 rounded-2xl border border-border bg-foreground/2 p-3">
          <dt className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Total</dt>
          <dd data-detail-morph="price" className="text-sm font-bold text-secondary">
            {unitPrice !== null ? formatPrice(unitPrice * item.quantity) : '-'}
          </dd>
        </div>
      </dl>

      <EditableDescription
        description={description}
        loading={descriptionLoading}
        // Not over a description that could not be read.
        onChange={onChangeDescription && !descriptionUnknown ? (next) => onChangeDescription(item, next) : undefined}
      />

      {item.product && <CategoryField product={item.product} onChange={onChangeCategory && ((category) => onChangeCategory(item, category))} />}

      {onRemove && (
        <button
          type="button"
          onClick={() => onRemove(item)}
          className="w-full rounded-2xl px-4 py-3.5 text-sm font-bold text-destructive ring-1 ring-destructive/30 transition-colors hover:bg-destructive/10"
        >
          Quitar de la lista
        </button>
      )}
    </DetailModal>
  )
}
