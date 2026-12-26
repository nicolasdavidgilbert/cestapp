import { AppModal, ModalHeader } from '@/src/components/organisms/AppModal'
import { PrimaryButton } from '@/src/components/atoms/FormControls'
import { ProductFields } from '@/src/features/products/components/ProductFields'
import { ExistingProductNotice } from '@/src/features/products/components/ExistingProductNotice'
import { findByTitle } from '@/src/utils/searchText'
import type { ProductCreateModalProps } from '@/src/features/products/types'

export function ProductCreateModal({
  open,
  products,
  onOpenExisting,
  newProduct,
  setNewProduct,
  onClose,
  onSubmit,
}: ProductCreateModalProps) {
  const existing = findByTitle(products, newProduct.title)

  return (
    <AppModal
      open={open}
      onClose={onClose}
      overlayClassName="items-end backdrop-blur-sm p-4 sm:items-center sm:p-6"
      panelClassName="w-full max-w-xl animate-in slide-in-from-bottom duration-300 rounded-[2.5rem] p-8"
    >
      <ModalHeader
        title="Nuevo Producto"
        subtitle="Añade tu producto al catálogo"
        onClose={onClose}
        className="mb-8 border-0 bg-transparent p-0"
      />

      <form onSubmit={onSubmit} className="space-y-4">
        <ProductFields
          value={newProduct}
          onChange={(field, value) => setNewProduct((current) => ({ ...current, [field]: value }))}
          showDescription
          showPrice
          autoFocus
          titlePlaceholder="Ej: Leche semidesnatada"
          pricePlaceholder="0.00"
        />

        {existing && <ExistingProductNotice product={existing} actionLabel="Abrir" onAction={() => onOpenExisting(existing)} />}

        <PrimaryButton type="submit" disabled={!newProduct.title.trim()} className="mt-2 w-full">
          {existing ? 'Crear otro igual' : 'Crear producto'}
        </PrimaryButton>
      </form>
    </AppModal>
  )
}
