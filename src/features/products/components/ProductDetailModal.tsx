'use client'

import { DetailModal } from '@/src/components/organisms/DetailModal'
import { EditablePrice } from '@/src/features/dashboard/components/list/EditablePrice'
import type { ProductRecord } from '@/src/types/product'

type ProductDetailModalProps = {
  product: ProductRecord
  origin: HTMLElement
  dismissed?: boolean
  onClose: () => void
  onChangePrice: (price: number) => void
  onAddToList: () => void
  onEdit: () => void
  onArchive: () => void
  onRestore: () => void
}

const actionClass = 'rounded-2xl px-4 py-3.5 text-sm font-bold transition-colors'

/** Detail of a product of the catalogue, like the one of a list item. */
export function ProductDetailModal({ product, origin, dismissed, onClose, onChangePrice, onAddToList, onEdit, onArchive, onRestore }: ProductDetailModalProps) {
  const archived = Boolean(product.archived_at)
  const description = product.description?.trim()

  return (
    <DetailModal
      origin={origin}
      title={product.title}
      eyebrow={archived ? 'Archivado' : 'En tu catálogo'}
      eyebrowClassName={archived ? 'text-muted-foreground' : 'text-secondary'}
      onClose={onClose}
      dismissed={dismissed}
    >
      <dl className="grid grid-cols-3 gap-3">
        <EditablePrice price={product.current_price} onChange={onChangePrice} morph="price" />
        <div className="col-span-2 space-y-1 rounded-2xl border border-border bg-foreground/2 p-3">
          <dt className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Último cambio</dt>
          <dd className="text-sm font-bold text-foreground">
            {new Date(product.updated_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}
          </dd>
        </div>
      </dl>

      <div className="space-y-2">
        <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-muted-foreground">Descripción</span>
        {description ? (
          <p className="text-sm leading-relaxed whitespace-pre-line wrap-break-word text-foreground/85">{description}</p>
        ) : (
          <p className="text-sm italic text-muted-foreground">Sin descripción</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {archived ? (
          <button type="button" onClick={onRestore} className={`${actionClass} col-span-2 bg-foreground text-background hover:opacity-90`}>
            Recuperar producto
          </button>
        ) : (
          <>
            <button type="button" onClick={onAddToList} className={`${actionClass} col-span-2 bg-foreground text-background hover:opacity-90`}>
              Añadir a una lista
            </button>
            <button type="button" onClick={onEdit} className={`${actionClass} text-foreground ring-1 ring-border hover:bg-foreground/5`}>
              Editar
            </button>
            <button type="button" onClick={onArchive} className={`${actionClass} text-destructive ring-1 ring-destructive/30 hover:bg-destructive/10`}>
              Archivar
            </button>
          </>
        )}
      </div>
    </DetailModal>
  )
}
