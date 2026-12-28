'use client'
import { Fragment, useState, useCallback, useEffect, useMemo, useRef, ViewTransition } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { useListRealtime } from '@/src/features/dashboard/hooks/useListRealtime'
import { useListDerivedState } from '@/src/features/dashboard/hooks/useListDerivedState'
import { useListItemMutations } from '@/src/features/dashboard/hooks/useListItemMutations'
import { useListResources } from '@/src/features/dashboard/hooks/useListResources'
import { PrimaryButton, TextInput } from '@/src/components/atoms/FormControls'
import { ListPageTransition } from '@/src/components/atoms/ListPageTransition'
import { UserAvatar } from '@/src/components/atoms/UserAvatar'
import { AddProductModal } from '@/src/features/dashboard/components/list/AddProductModal'
import { FloatingActionButton } from '@/src/components/atoms/FloatingActionButton'
import { DragHandle } from '@/src/components/atoms/DragHandle'
import { useSortable } from '@/src/hooks/useSortable'
import { CheckedListItemRow, PendingListItemRow } from '@/src/features/dashboard/components/list/ListItemRow'
import { ListItemDetailModal } from '@/src/features/dashboard/components/list/ListItemDetailModal'
import { Toast } from '@/src/components/atoms/Toast'
import { UndoToast } from '@/src/components/atoms/UndoToast'
import { PullToRefreshIndicator } from '@/src/components/atoms/PullToRefreshIndicator'
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh'
import { useUndoToast } from '@/src/hooks/useUndoToast'
import { ProtectedPageLoader } from '@/src/components/atoms/AsyncPageState'
import { useProtectedUser } from '@/src/hooks/useProtectedUser'
import { useProductHabits } from '@/src/features/products/hooks/useProductHabits'
import { useTimedValue } from '@/src/hooks/useTimedValue'
import type { DashboardTab, DashboardTabDefinition, InviteExpiryOption, InviteLink, ListChangedRealtimePayload, ListItem, RealtimeEventPayload, ShareByEmailResult, ShoppingListShare } from '@/src/features/dashboard/types'
import { getListChannel } from '@/src/features/dashboard/services/realtimeService'
import { parseOptionalPrice } from '@/src/utils/productValues'
import { CategoryHeading } from '@/src/components/atoms/CategoryHeading'
import { categoryOf, countByCategory, sortByCategory } from '@/src/utils/productCategories'
import { firstRpcRow } from '@/src/utils/rpc'
import { applyPendingOps, applyPriceToItems, applyPriceToProducts } from '@/src/features/offline/services/pendingOps'
import { enqueueItemChange, localOpsSince } from '@/src/features/offline/services/syncEngine'
import { leaveList, sendInviteEmail, transferList } from '@/src/features/dashboard/services/membershipService'
import { createInviteLinkRecord, deleteListShare, formatInviteStatus, getInviteExpiryDate, inviteExpiryOptions, publishListRealtimeEvent, publishUserListsRealtimeEvent, revokeInviteLinkRecord, shareListWithEmail } from '@/src/features/dashboard/services/listDetailService'

const GROUPING_STORAGE_KEY = 'list_by_category'

function readGrouping() {
  try {
    return localStorage.getItem(GROUPING_STORAGE_KEY) !== 'false'
  } catch {
    return true
  }
}

export default function ListDetailPage() {
  const [byCategory, setByCategory] = useState(readGrouping)
  const router = useRouter()
  const params = useParams()
  const listId = params.id as string
  const { user, loading: authLoading } = useProtectedUser()
  const {
    canManageMembers,
    error,
    inviteLinks,
    items,
    list,
    listNameDraft,
    loading,
    loadingInviteLinks,
    members,
    products,
    loadData,
    loadInviteLinks,
    loadMembers,
    setError,
    setItems,
    setList,
    setListNameDraft,
    setProducts,
  } = useListResources({ listId, userId: user?.id })
  const [showAddProduct, setShowAddProduct] = useState(false)
  const [itemDetail, setItemDetail] = useState<{ itemId: string; origin: HTMLElement; dismissed?: boolean } | null>(null)
  const openItemDetail = useCallback((item: ListItem, origin: HTMLElement) => setItemDetail({ itemId: item.id, origin }), [])
  const afterItemDetailRef = useRef<(() => void) | null>(null)
  const closeItemDetail = useCallback(() => {
    setItemDetail(null)
    const next = afterItemDetailRef.current
    afterItemDetailRef.current = null
    next?.()
  }, [])
  // The press turned into a drag: the detail closes with its animation.
  const dismissItemDetail = useCallback(() => setItemDetail((current) => current && { ...current, dismissed: true }), [])
  const [newProduct, setNewProduct] = useState({ title: '', description: '', price: '' })
  // "Compartir" in the dashboard's quick actions links here with #gestion.
  // Read on the client only; the page shows a loader until the user is known.
  const [activeTab, setActiveTab] = useState<DashboardTab>(() =>
    typeof window !== 'undefined' && window.location.hash === '#gestion' ? 'settings' : 'products'
  )
  const [shareEmail, setShareEmail] = useState('')
  const [sharingEmail, setSharingEmail] = useState(false)
  const [productSearch, setProductSearch] = useState('')
  const [quickProductPrice, setQuickProductPrice] = useState('')
  const habits = useProductHabits(user?.id)
  const [openedAt] = useState(() => Date.now())
  const { value: successMessage, show: showSuccess } = useTimedValue('', 1800)
  const [inviteExpiry, setInviteExpiry] = useState<InviteExpiryOption>('7d')
  const [generatingInviteLink, setGeneratingInviteLink] = useState(false)
  const [revokingInviteId, setRevokingInviteId] = useState<string | null>(null)
  const { value: copiedLinkToken, show: showCopiedLink } = useTimedValue<string | null>(null, 1600)
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null)
  /** Leaving the list, or giving it to someone else. */
  const [changingMembership, setChangingMembership] = useState(false)

  const listChannel = getListChannel(listId)

  const publishListEvent = useCallback(
    async (eventName: string, payload: RealtimeEventPayload) => {
      if (!user) return
      await publishListRealtimeEvent(listChannel, eventName, {
        ...payload,
        list_id: listId,
        user_id: user.id,
        timestamp: new Date().toISOString(),
      })
    },
    [listChannel, listId, user]
  )

  const publishUserListsEvent = useCallback(
    async (targetUserId: string, action: string) => {
      if (!targetUserId) return
      await publishUserListsRealtimeEvent(targetUserId, listId, action, user?.id)
    },
    [listId, user?.id]
  )

  const {
    addEntries,
    addExistingProduct,
    reduceProduct,
    setChecked,
    updateCategory,
    createProduct,
    removeCheckedItems,
    removeItem,
    toggleChecked,
    updateDescription,
    updatePrice,
    updateQuantity,
  } = useListItemMutations({
    listId,
    items,
    products,
    setItems,
    setProducts,
    setError,
    showSuccess,
  })

  const applyRealtimeListChange = useCallback(
    (payload: ListChangedRealtimePayload) => {
      switch (payload.action) {
        case 'item_added':
        case 'product_created': {
          if (!payload.item) {
            void loadData()
            return
          }

          const incomingItem = {
            ...payload.item,
            product: payload.product ?? payload.item.product,
          }

          setItems((current) => {
            const existingById = current.some((item) => item.id === incomingItem.id)
            if (existingById) {
              return current.map((item) => (item.id === incomingItem.id ? incomingItem : item))
            }

            const existingByProduct = current.some((item) => item.product_id === incomingItem.product_id)
            if (existingByProduct) {
              return current.map((item) =>
                item.product_id === incomingItem.product_id
                  ? { ...item, quantity: incomingItem.quantity, checked: incomingItem.checked }
                  : item
              )
            }

            return [incomingItem, ...current]
          })

          if (payload.product) {
            setProducts((current) => {
              const exists = current.some((product) => product.id === payload.product!.id)
              if (exists) return current.map((product) => (product.id === payload.product!.id ? { ...product, ...payload.product! } : product))
              // These are the user's own products: another member's is not one of them.
              return payload.user_id === user?.id ? [payload.product!, ...current] : current
            })
          }
          return
        }

        case 'item_checked': {
          if (!payload.item_id || typeof payload.checked !== 'boolean') {
            void loadData()
            return
          }

          setItems((current) =>
            current.map((item) => (item.id === payload.item_id ? { ...item, checked: payload.checked! } : item))
          )
          return
        }

        case 'item_quantity': {
          if (!payload.item_id || typeof payload.quantity !== 'number') {
            void loadData()
            return
          }

          setItems((current) =>
            current.map((item) => (item.id === payload.item_id ? { ...item, quantity: payload.quantity! } : item))
          )
          return
        }

        case 'product_price': {
          const { product_id: productId, price } = payload
          if (!productId || typeof price !== 'number') {
            void loadData()
            return
          }

          setItems((current) => applyPriceToItems(current, productId, price))
          setProducts((current) => applyPriceToProducts(current, productId, price))
          return
        }

        case 'items_reordered': {
          const orderedIds = payload.ordered_item_ids
          if (!Array.isArray(orderedIds)) {
            void loadData()
            return
          }

          const positions = new Map(orderedIds.map((id, index) => [id, index]))
          setItems((current) =>
            current.map((item) => (positions.has(item.id) ? { ...item, position: positions.get(item.id) } : item))
          )
          return
        }

        case 'item_removed': {
          if (!payload.item_id) {
            void loadData()
            return
          }

          setItems((current) => current.filter((item) => item.id !== payload.item_id))
          return
        }

        default:
          void loadData()
      }
    },
    [loadData, setItems, setProducts, user?.id]
  )

  // Our changes still waiting to be sent will be the last word: keep them on top.
  const handleListRealtimeChange = useCallback(
    (payload: ListChangedRealtimePayload) => {
      applyRealtimeListChange(payload)
      setItems((current) => applyPendingOps(current, localOpsSince(listId, Infinity)))
    },
    [applyRealtimeListChange, listId, setItems]
  )

  const handleMembersRealtimeChange = useCallback(() => {
    void loadMembers()
    void loadData()
  }, [loadData, loadMembers])

  const handleInviteLinksRealtimeChange = useCallback(() => {
    void loadInviteLinks()
  }, [loadInviteLinks])

  function buildInviteUrl(token: string) {
    if (typeof window === 'undefined') return `/invite/${token}`
    return `${window.location.origin}/invite/${token}`
  }

  async function addMemberByEmail() {
    if (!canManageMembers || !user) return
    const targetEmail = shareEmail.trim().toLowerCase()
    if (!targetEmail) return
    if (targetEmail === user.email.toLowerCase()) {
      setError('No necesitas compartir la lista contigo mismo.')
      return
    }

    setSharingEmail(true)
    setError('')

    const { data, error } = await shareListWithEmail(listId, targetEmail)

    if (error) {
      setError(error.message)
      setSharingEmail(false)
      return
    }

    const shareResult = firstRpcRow<ShareByEmailResult>(data)
    if (!shareResult) {
      setError('No se pudo compartir la lista con ese email.')
      setSharingEmail(false)
      return
    }

    if (shareResult.already_shared) {
      setError('Ese usuario ya tiene acceso a la lista.')
      setSharingEmail(false)
      return
    }

    setShareEmail('')
    showSuccess('Acceso compartido')
    // The access is already given: the email does not hold up the rest.
    void sendInviteEmail(listId, shareResult.shared_user_id).then((sent) =>
      showSuccess(sent ? 'Le hemos avisado por correo' : 'Tiene acceso, pero no se le pudo avisar por correo')
    )
    await loadMembers()
    await publishListEvent('members_changed', {
      action: 'added_by_email',
      target_user_id: shareResult.shared_user_id,
      target_email: shareResult.shared_email,
    })
    await publishUserListsEvent(shareResult.shared_user_id, 'shared')
    await publishUserListsEvent(user.id, 'shared')
    setSharingEmail(false)
  }

  async function createInviteLink() {
    if (!canManageMembers || !user) return

    setGeneratingInviteLink(true)
    setError('')
    const { data, error } = await createInviteLinkRecord(listId, user.id, getInviteExpiryDate(inviteExpiry))

    if (error) {
      setError(error.message)
      setGeneratingInviteLink(false)
      return
    }

    if (data) {
      await loadInviteLinks()
      await publishListEvent('invite_links_changed', { action: 'created', invite_id: data.id })
      await publishUserListsEvent(user.id, 'updated')
      showSuccess('Enlace creado')
    }
    setGeneratingInviteLink(false)
  }

  async function revokeInviteLink(invite: InviteLink) {
    if (!canManageMembers || !user) return

    setRevokingInviteId(invite.id)
    setError('')
    const { error } = await revokeInviteLinkRecord(invite.id)

    if (error) {
      setError(error.message)
      setRevokingInviteId(null)
      return
    }

    await loadInviteLinks()
    await publishListEvent('invite_links_changed', { action: 'revoked', invite_id: invite.id })
    showSuccess('Enlace revocado')
    setRevokingInviteId(null)
  }

  async function copyInviteLink(token: string) {
    const inviteUrl = buildInviteUrl(token)
    try {
      await navigator.clipboard.writeText(inviteUrl)
      showCopiedLink(token)
      showSuccess('Enlace copiado')
    } catch {
      setError('No se pudo copiar el enlace.')
    }
  }

  function updateListName() {
    if (!canManageMembers || !list) return
    const name = listNameDraft.trim()
    if (!name || name === list.name) return

    setError('')
    if (!enqueueItemChange({ type: 'rename', name, listId, itemId: listId, productId: '' })) {
      setError('No se pudo guardar el cambio: no queda espacio en este dispositivo.')
      return
    }
    setList({ ...list, name })
    setListNameDraft(name)
    showSuccess('Nombre actualizado')
  }

  async function removeMember(member: ShoppingListShare) {
    if (!canManageMembers) return
    const memberLabel = member.shared_email || member.user_id
    if (!window.confirm(`Quitar acceso a ${memberLabel}?`)) return

    setRemovingMemberId(member.id)
    setError('')
    const { error } = await deleteListShare(member.id)

    if (error) {
      setError(error.message)
      setRemovingMemberId(null)
      return
    }

    await loadMembers()
    await publishListEvent('members_changed', { action: 'removed', target_user_id: member.user_id })
    await publishUserListsEvent(member.user_id, 'unshared')
    await publishUserListsEvent(user!.id, 'shared')
    showSuccess('Acceso retirado')
    setRemovingMemberId(null)
  }

  async function makeOwner(member: ShoppingListShare) {
    if (!canManageMembers || !list || !user) return
    const name = member.shared_email || 'esta persona'
    if (!window.confirm(`¿Hacer dueño de «${list.name}» a ${name}? Tú seguirás como miembro, y solo ${name} podrá devolverte la lista. Los enlaces de invitación activos dejarán de funcionar.`)) return

    setChangingMembership(true)
    setError('')
    const error = await transferList(list, user.id, member.user_id)
    setChangingMembership(false)
    if (error) {
      setError(error)
      return
    }
    setList({ ...list, owner_id: member.user_id })
    showSuccess('La lista ya tiene nuevo dueño')
  }

  async function leave() {
    if (canManageMembers || !list || !user) return
    if (!window.confirm(`¿Salir de «${list.name}»? Dejarás de verla. Los productos que añadiste se quedan en ella.`)) return

    setChangingMembership(true)
    setError('')
    const error = await leaveList(list, user.id)
    if (error) {
      setChangingMembership(false)
      setError(error)
      return
    }
    router.push('/dashboard')
  }

  function createProductWithValues(titleInput: string, descriptionInput: string, priceInput: string) {
    const title = titleInput.trim()
    if (!title) return null

    const price = parseOptionalPrice(priceInput)
    if (price === undefined) {
      showSuccess('Ese precio no es válido')
      return null
    }
    const productId = createProduct(title, descriptionInput.trim() || null, price)
    if (productId) showSuccess(`${title} añadido`)
    return productId
  }

  function addProduct(productId: string) {
    const added = addExistingProduct(productId)
    if (added) showSuccess(`${products.find((product) => product.id === productId)?.title ?? 'Producto'} añadido`)
    return added
  }

  function openAddProduct() {
    // What was waiting for its undo is final now: a removed product can be added again.
    undoToast.dismiss()
    setShowAddProduct(true)
  }

  /** Everything in the cart goes back to be bought, for a list used again and again. */
  function buyAgain() {
    const bought = itemsRef.current.filter((item) => item.checked)
    if (bought.length === 0 || !bought.every((item) => setChecked(item, false))) return
    undoToast.show(bought.length === 1 ? '1 producto vuelve a la lista' : `${bought.length} productos vuelven a la lista`, {
      onUndo: () => {
        for (const { id } of bought) {
          const current = itemsRef.current.find((item) => item.id === id)
          if (current && !current.checked) setChecked(current, true)
        }
      },
    })
  }

  function deleteList() {
    const others = members.length > 0 ? ' Desaparecerá también para las personas con las que la compartes.' : ''
    if (!confirm(`¿Eliminar esta lista?${others}`)) return
    setError('')
    if (!enqueueItemChange({ type: 'delete-list', listId, itemId: listId, productId: '' })) {
      setError('No se pudo guardar el cambio: no queda espacio en este dispositivo.')
      return
    }
    router.push('/dashboard')
  }

  // Pull down at the top of the page to reload the list.
  const pullToRefresh = usePullToRefresh(loadData, { disabled: showAddProduct })

  // Swipe gestures, with undo. A swiped-away item is only hidden until the
  // undo toast goes away; then it is deleted for real.
  const undoToast = useUndoToast()
  const [hiddenItemIds, setHiddenItemIds] = useState<ReadonlySet<string>>(() => new Set())
  const visibleItems = useMemo(
    () => (hiddenItemIds.size === 0 ? items : items.filter((item) => !hiddenItemIds.has(item.id))),
    [hiddenItemIds, items]
  )
  const itemsRef = useRef(items)
  useEffect(() => {
    itemsRef.current = items
  }, [items])

  const setItemHidden = useCallback((itemId: string, hidden: boolean) => {
    setHiddenItemIds((current) => {
      const next = new Set(current)
      if (hidden) next.add(itemId)
      else next.delete(itemId)
      return next
    })
  }, [])

  const swipeRemoveItem = (item: ListItem) => {
    setItemHidden(item.id, true)
    undoToast.show(`${item.product?.title || 'Producto'} eliminado`, {
      onUndo: () => setItemHidden(item.id, false),
      onCommit: () => {
        removeItem(item.id, { confirm: false })
        setItemHidden(item.id, false)
      },
    })
  }

  const swipeToggleItem = (item: ListItem) => {
    toggleChecked(item)
    const title = item.product?.title || 'Producto'
    undoToast.show(item.checked ? `${title} vuelve a Por comprar` : `${title} al carrito`, {
      onUndo: () => {
        const current = itemsRef.current.find((currentItem) => currentItem.id === item.id)
        if (current && current.checked !== item.checked) toggleChecked(current)
      },
    })
  }

  const {
    uncheckedItems,
    checkedItems,
    checkedTotal,
    total,
    remainingTotal,
    progress,
    filteredProducts,
    suggestedProducts,
  } = useListDerivedState({ items: visibleItems, products, productSearch, habits, now: openedAt })
  // Look the item up live so realtime changes show in the open modal; if it is
  // removed meanwhile, the modal closes with it.
  const detailItem = itemDetail ? items.find((item) => item.id === itemDetail.itemId) ?? null : null

  // Manual order, shared with the list's members: applied at once.
  const reorderItems = useCallback(
    (orderedIds: string[]) => {
      if (!enqueueItemChange({ type: 'order', orderedIds, listId, itemId: listId, productId: '' })) {
        setError('No se pudo guardar el orden: no queda espacio en este dispositivo.')
        return
      }
      setItems((current) => applyPendingOps(current, localOpsSince(listId, Infinity)))
    },
    [listId, setError, setItems]
  )
  const pendingIds = useMemo(
    () => (byCategory ? sortByCategory(uncheckedItems, (item) => item.product) : uncheckedItems).map((item) => item.id),
    [byCategory, uncheckedItems]
  )
  const pendingCounts = useMemo(() => countByCategory(uncheckedItems.map((item) => item.product)), [uncheckedItems])
  const checkedIds = useMemo(() => checkedItems.map((item) => item.id), [checkedItems])
  const itemsById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items])
  // Each section is reordered on its own; the saved order keeps "Por comprar" first.
  const categoryIdOf = useCallback((id: string) => categoryOf(itemsById.get(id)?.product).id, [itemsById])
  const pendingSortable = useSortable({
    ids: pendingIds,
    onReorder: (orderedIds) => {
      if (!byCategory) return reorderItems([...orderedIds, ...checkedIds])
      // Grouping is only how it looks here: in the saved order, shared with the
      // members, the products of a section swap places among themselves.
      const manualIds = uncheckedItems.map((item) => item.id)
      const used = new Map<string, number>()
      const nextIds = manualIds.map((id) => {
        const category = categoryIdOf(id)
        const position = used.get(category) ?? 0
        used.set(category, position + 1)
        return orderedIds.filter((orderedId) => categoryIdOf(orderedId) === category)[position]
      })
      reorderItems([...nextIds, ...checkedIds])
    },
    groupOf: byCategory ? categoryIdOf : undefined,
  })

  function changeGrouping(next: boolean) {
    setByCategory(next)
    try {
      localStorage.setItem(GROUPING_STORAGE_KEY, String(next))
    } catch {
      // It still applies until the page is closed.
    }
  }
  const checkedSortable = useSortable({
    ids: checkedIds,
    onReorder: (orderedIds) => reorderItems([...pendingIds, ...orderedIds]),
  })

  useListRealtime({
    canManageMembers,
    listId,
    onInviteLinksChanged: handleInviteLinksRealtimeChange,
    onListChanged: handleListRealtimeChange,
    onMembersChanged: handleMembersRealtimeChange,
    userId: user?.id ?? '',
  })

  if (authLoading || !user) {
    return <ProtectedPageLoader label="Sincronizando lista" />
  }

  return (
    <ListPageTransition>
    <main className="min-h-safe-screen w-full px-4 sm:px-6 py-10 pb-40">
      <div className="mx-auto w-full max-w-4xl space-y-6">
        <header className="space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-3">
              <Link
                href="/dashboard"
                transitionTypes={['list-close']}
                className="group inline-flex items-center gap-2 rounded-full border border-border bg-muted/20 px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground transition-all hover:bg-muted/40 hover:text-foreground"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor" className="w-3 h-3 transition-transform group-hover:-translate-x-1">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                </svg>
                Volver al Panel
              </Link>
              <div className="space-y-2">
                <div className="space-y-0.5">
                  <ViewTransition name={`list-name-${listId}`} share="list-name" default="none">
                    <h1 className="w-fit max-w-full truncate text-2xl font-bold tracking-tight text-foreground sm:text-3xl bg-clip-text text-transparent bg-linear-to-br from-foreground via-foreground/90 to-foreground/60">
                      {list?.name || 'Cargando...'}
                    </h1>
                  </ViewTransition>
                  <p className="text-xs text-muted-foreground font-medium tracking-tight sm:text-sm">Gestiona productos, cantidades y presupuesto.</p>
                </div>
                <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
                  <div className="rounded-2xl border border-border bg-muted/20 px-2 py-2 backdrop-blur-sm sm:min-w-32.5 sm:px-3">
                    <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Total</p>
                    <p className="text-sm font-black text-foreground sm:text-base">{total.toFixed(2)} <span className="text-[9px] font-bold text-secondary sm:text-[10px]">EUR</span></p>
                  </div>
                  <div className="rounded-2xl border border-border bg-muted/20 px-2 py-2 backdrop-blur-sm sm:min-w-32.5 sm:px-3">
                    <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Pendiente</p>
                    <p className="text-sm font-black text-foreground sm:text-base">{remainingTotal.toFixed(2)} <span className="text-[9px] font-bold text-secondary sm:text-[10px]">EUR</span></p>
                  </div>
                  <div className="rounded-2xl border border-secondary/30 bg-secondary/10 px-2 py-2 backdrop-blur-sm sm:hidden">
                    <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-secondary/80">En carrito</p>
                    <p className="text-sm font-black text-foreground">{checkedTotal.toFixed(2)} <span className="text-[9px] font-bold text-secondary">EUR</span></p>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex w-full flex-col gap-3 sm:w-auto sm:min-w-62.5">
              <div className="relative hidden overflow-hidden rounded-2xl border border-secondary/20 bg-secondary/5 p-4 backdrop-blur-md sm:block">
                <div className="absolute inset-0 bg-linear-to-br from-secondary/10 to-transparent opacity-50" />
                <div className="relative space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-secondary/80">En carrito</p>
                  <p className="text-2xl font-black text-foreground">{checkedTotal.toFixed(2)} <span className="text-xs font-bold text-secondary">EUR</span></p>
                  <div className="mt-2 w-full h-1 bg-muted/20 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-linear-to-r from-secondary to-secondary/80 transition-all duration-700 ease-out"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              </div>
              {activeTab === 'products' && (
                <div className="hidden sm:block">
                  <button
                    onClick={openAddProduct}
                    className="group relative flex w-full items-center justify-center overflow-hidden rounded-2xl bg-linear-to-br from-secondary to-secondary/80 px-4 py-3 text-xs font-bold uppercase tracking-widest text-secondary-foreground shadow-lg shadow-secondary/20 transition-all hover:scale-[1.01] active:scale-[0.98]"
                  >
                    <span className="absolute inset-0 bg-foreground/10 opacity-0 transition-opacity group-hover:opacity-100" />
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor" className="relative w-4 h-4 mr-2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                    </svg>
                    <span className="relative">Añadir Producto</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex w-full items-center gap-1 rounded-2xl border border-border bg-muted/20 p-1.5 backdrop-blur-md overflow-x-auto sm:overflow-x-visible">
            {([
              { id: 'products', label: 'Productos', icon: <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5m6 4.125l2.25 2.25m0 0l2.25-2.25M12 13.875V7.5M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" /></svg> },
              { id: 'settings', label: 'Gestión', icon: <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" /></svg> },
              { id: 'stats', label: 'Estadísticas', icon: <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6a7.5 7.5 0 107.5 7.5h-7.5V6z" /><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 10.5H21A7.5 7.5 0 0013.5 3v7.5z" /></svg> },
            ] as DashboardTabDefinition[]).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3 py-2.5 text-[10px] sm:text-xs font-bold uppercase tracking-widest transition-all ${
                  activeTab === tab.id
                    ? 'bg-linear-to-br from-secondary to-secondary/80 text-secondary-foreground shadow-lg shadow-secondary/20'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
                }`}
              >
                {tab.icon}
                <span className="hidden min-[400px]:inline">{tab.label}</span>
                <span className="min-[400px]:hidden">{tab.id === 'products' ? 'Prods' : tab.id === 'settings' ? 'Gest' : 'Est'}</span>
              </button>
            ))}
          </div>
        </header>

        {error && (
          <div className="rounded-2xl border border-destructive/20 bg-destructive/10 px-6 py-4 text-sm font-medium text-destructive backdrop-blur-md">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-4 py-10">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-2xl border border-border bg-muted/20" />
            ))}
          </div>
        ) : activeTab === 'products' ? (
          <div className="space-y-8">
            {uncheckedItems.length === 0 && checkedItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center space-y-6">
                <div className="h-24 w-24 flex items-center justify-center rounded-4xl bg-muted/20 text-muted-foreground ring-1 ring-border/20">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor" className="w-12 h-12">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z" />
                  </svg>
                </div>
                <div className="space-y-2">
                  <h2 className="text-xl font-bold text-foreground tracking-tight">Tu lista está vacía</h2>
                  <p className="text-muted-foreground text-sm max-w-xs mx-auto">Añade productos de tu catálogo o crea nuevos para empezar a comprar.</p>
                </div>
                <div className="flex flex-col items-center gap-3">
                  <button
                    onClick={openAddProduct}
                    className="group relative inline-flex items-center justify-center overflow-hidden rounded-2xl bg-linear-to-br from-secondary to-secondary/80 px-8 py-4 text-base font-bold text-secondary-foreground shadow-xl shadow-secondary/20 transition-all hover:scale-[1.02] active:scale-95"
                  >
                    <span className="absolute inset-0 bg-foreground/10 opacity-0 transition-opacity group-hover:opacity-100" />
                    Añadir mi primer producto
                  </button>
                  {suggestedProducts.length > 0 && (
                    <div className="flex flex-wrap justify-center gap-2">
                      {suggestedProducts.map((product) => (
                        <button
                          key={product.id}
                          onClick={() => addProduct(product.id)}
                          className="rounded-full border border-border bg-muted/20 px-3 py-1.5 text-[10px] font-bold text-muted-foreground transition-all hover:bg-muted/40 hover:text-foreground"
                        >
                          {product.title}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <section className="space-y-6">
                {uncheckedItems.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-secondary ml-1">Por comprar</p>
                      <div role="group" aria-label="Ordenar la lista" className="flex shrink-0 gap-1 rounded-xl border border-border bg-muted/20 p-1">
                        {[
                          { label: 'Por tipo', value: true },
                          { label: 'Mi orden', value: false },
                        ].map((option) => (
                          <button
                            key={option.label}
                            type="button"
                            aria-pressed={byCategory === option.value}
                            onClick={() => changeGrouping(option.value)}
                            className={`h-8 rounded-lg px-3 text-[11px] font-bold transition-colors ${byCategory === option.value ? 'bg-secondary/15 text-secondary' : 'text-muted-foreground hover:text-foreground'}`}
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-3">
                      {pendingSortable.order.map((id, index) => {
                        const item = itemsById.get(id)
                        if (!item) return null
                        const category = categoryOf(item.product)
                        const previousId = pendingSortable.order[index - 1]
                        const startsCategory = byCategory && (!previousId || categoryIdOf(previousId) !== category.id)
                        return (
                        <Fragment key={id}>
                        {startsCategory && <CategoryHeading label={category.label} count={pendingCounts.get(category.id) ?? 0} />}
                        <div ref={pendingSortable.getItemRef(id)}>
                        <PendingListItemRow
                          item={item}
                          updating={false}
                          onToggleChecked={(nextItem) => toggleChecked(nextItem)}
                          onUpdateQuantity={(nextItem, delta) => updateQuantity(nextItem, delta)}
                          onRemove={(itemId) => removeItem(itemId)}
                          onSwipeToggle={swipeToggleItem}
                          onSwipeRemove={swipeRemoveItem}
                          onLongPress={openItemDetail}
                          onLongPressDrag={(_item, origin, current) => {
                            // The detail opened on the press; moving turns it into a drag.
                            dismissItemDetail()
                            pendingSortable.startDrag(id, origin, current)
                          }}
                          dragHandle={
                            <DragHandle
                              handleProps={pendingSortable.getHandleProps(id)}
                              label={`Reordenar ${item.product?.title ?? 'producto'}`}
                              dragging={pendingSortable.draggingId === id}
                            />
                          }
                        />
                        </div>
                        </Fragment>
                        )
                      })}
                    </div>
                  </div>
                )}

                {checkedItems.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-primary/70 ml-1">En el carrito</p>
                      <div className="flex shrink-0 gap-2">
                        <button
                          type="button"
                          onClick={buyAgain}
                          className="h-8 rounded-lg border border-border px-3 text-[11px] font-bold text-foreground transition-colors hover:bg-foreground/5"
                        >
                          Volver a comprar
                        </button>
                        <button
                          type="button"
                          onClick={() => removeCheckedItems()}
                          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-destructive/20 bg-destructive/10 px-3 text-[10px] font-bold uppercase tracking-widest text-destructive transition-all hover:bg-destructive hover:text-destructive-foreground disabled:cursor-wait disabled:opacity-50"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="h-3.5 w-3.5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                          </svg>
                          Vaciar
                        </button>
                      </div>
                    </div>
                    <div className="space-y-3">
                      {checkedSortable.order.map((id) => {
                        const item = itemsById.get(id)
                        if (!item) return null
                        return (
                        <div key={id} ref={checkedSortable.getItemRef(id)}>
                        <CheckedListItemRow
                          item={item}
                          updating={false}
                          onToggleChecked={(nextItem) => toggleChecked(nextItem)}
                          onSwipeToggle={swipeToggleItem}
                          onSwipeRemove={swipeRemoveItem}
                          onLongPress={openItemDetail}
                          onLongPressDrag={(_item, origin, current) => {
                            // The detail opened on the press; moving turns it into a drag.
                            dismissItemDetail()
                            checkedSortable.startDrag(id, origin, current)
                          }}
                          dragHandle={
                            <DragHandle
                              handleProps={checkedSortable.getHandleProps(id)}
                              label={`Reordenar ${item.product?.title ?? 'producto'}`}
                              dragging={checkedSortable.draggingId === id}
                            />
                          }
                        />
                        </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </section>
            )}
            
          </div>
        ) : activeTab === 'settings' ? (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <section className="rounded-3xl sm:rounded-[2.5rem] border border-border bg-muted/20 p-6 sm:p-10 backdrop-blur-md space-y-10">
              <div className="space-y-8">
                <div className="space-y-4">
                  <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-secondary">General</span>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-muted-foreground ml-1">Nombre de la lista</label>
                    <div className="flex flex-col gap-3 sm:flex-row">
                      <TextInput
                        type="text"
                        value={listNameDraft}
                        onChange={(e) => setListNameDraft(e.target.value)}
                        disabled={!canManageMembers}
                        placeholder="Nombre de la lista"
                      />
                      {canManageMembers && (
                        <PrimaryButton
                          type="button"
                          onClick={() => updateListName()}
                          disabled={!listNameDraft.trim()}
                          tone="foreground"
                          className="shrink-0 px-8 py-3 text-sm"
                        >
                          Actualizar
                        </PrimaryButton>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-4 pt-4 border-t border-border">
                  <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-secondary">Compartir con Email</span>
                  {!canManageMembers ? (
                    <p className="rounded-2xl bg-secondary/10 p-4 text-xs font-medium text-secondary ring-1 ring-secondary/20">
                      Solo el propietario puede gestionar los accesos compartidos.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex flex-col gap-3 sm:flex-row">
                        <TextInput
                          type="email"
                          value={shareEmail}
                          onChange={(e) => setShareEmail(e.target.value)}
                          placeholder="email@ejemplo.com"
                        />
                        <PrimaryButton
                          type="button"
                          onClick={() => void addMemberByEmail()}
                          disabled={sharingEmail || !shareEmail.trim()}
                          className="shrink-0 px-8 py-3 text-sm"
                        >
                          {sharingEmail ? 'Compartiendo...' : 'Compartir'}
                        </PrimaryButton>
                      </div>
                      
                      {members.length > 0 && (
                        <div className="space-y-2">
                          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground ml-1">Miembros actuales</p>
                          <div className="grid gap-2">
                            {members.map((member) => (
                              <div key={member.id} className="flex items-center justify-between rounded-xl bg-muted/20 p-3 ring-1 ring-border/20">
                                <div className="flex items-center gap-3 min-w-0 mr-2">
                                  <UserAvatar
                                    email={member.shared_email || member.user_id}
                                    avatarUrl={member.avatar_url}
                                    size={36}
                                    className="rounded-xl shrink-0 ring-2 ring-border/10"
                                  />
                                  <div className="min-w-0">
                                    <span className="block truncate text-sm font-medium text-muted-foreground">{member.shared_email || member.user_id}</span>
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-secondary/70">Editor</span>
                                  </div>
                                </div>
                                <button
                                  onClick={() => void makeOwner(member)}
                                  disabled={changingMembership}
                                  className="ml-auto shrink-0 p-2 text-xs font-bold text-secondary hover:text-secondary/80 disabled:opacity-50"
                                >
                                  Hacer dueño
                                </button>
                                <button
                                  onClick={() => removeMember(member)}
                                  disabled={removingMemberId === member.id}
                                  className="text-xs font-bold text-destructive hover:text-destructive/80 p-2 shrink-0"
                                >
                                  {removingMemberId === member.id ? '...' : 'Quitar'}
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-4 pt-4 border-t border-border">
                  <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-secondary">Enlaces de Invitación</span>
                  {canManageMembers && (
                    <div className="space-y-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-xs text-muted-foreground max-w-60">Envía un enlace rápido por WhatsApp o Telegram.</p>
                        <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
                          <select
                            value={inviteExpiry}
                            onChange={(e) => setInviteExpiry(e.target.value as InviteExpiryOption)}
                            className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs font-bold text-foreground outline-none transition-all hover:bg-muted/40 dark:bg-muted dark:text-foreground sm:flex-none"
                          >
                            {inviteExpiryOptions.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                          <button
                            onClick={() => void createInviteLink()}
                            disabled={generatingInviteLink}
                            className="flex flex-1 items-center justify-center rounded-xl bg-muted/20 px-4 py-2 text-xs font-bold text-foreground ring-1 ring-border/40 transition-all hover:bg-muted/40 disabled:opacity-50 sm:flex-none"
                          >
                            {generatingInviteLink ? 'Generando...' : 'Nuevo Enlace'}
                          </button>
                        </div>
                      </div>

                      <div className="grid gap-3">
                        {loadingInviteLinks ? (
                          <div className="h-20 animate-pulse rounded-2xl bg-muted/20" />
                        ) : inviteLinks.length === 0 ? (
                          <p className="text-center py-6 text-xs text-muted-foreground font-medium italic">No hay enlaces activos en este momento.</p>
                        ) : (
                          inviteLinks.map((invite) => (
                            <div key={invite.id} className="flex flex-col gap-3 rounded-2xl bg-muted/40 p-4 ring-1 ring-border/20">
                              <div className="space-y-1">
                                <p className="truncate text-xs font-medium text-muted-foreground tracking-tight">{buildInviteUrl(invite.token)}</p>
                                <p className={`text-[10px] font-bold uppercase tracking-widest ${formatInviteStatus(invite) === 'Expirado' ? 'text-destructive' : 'text-secondary'}`}>
                                  {formatInviteStatus(invite)}
                                </p>
                              </div>
                              <div className="flex gap-2">
                                <button
                                  onClick={() => void copyInviteLink(invite.token)}
                                  className={`flex-1 flex items-center justify-center rounded-xl py-2.5 text-[10px] font-bold uppercase transition-all ${
                                    copiedLinkToken === invite.token ? 'bg-primary/20 text-primary' : 'bg-muted/20 text-muted-foreground hover:bg-muted/40'
                                  }`}
                                >
                                  {copiedLinkToken === invite.token ? 'Enlace Copiado' : 'Copiar URL'}
                                </button>
                                <button
                                  onClick={() => revokeInviteLink(invite)}
                                  disabled={revokingInviteId === invite.id}
                                  className="flex-1 flex items-center justify-center rounded-xl bg-destructive/10 py-2.5 text-[10px] font-bold uppercase text-destructive hover:bg-destructive/20 transition-all"
                                >
                                  Revocar
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {!canManageMembers && (
                <div className="space-y-4 pt-10">
                  <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-destructive/80">Zona de Riesgo</span>
                  <button
                    onClick={() => void leave()}
                    disabled={changingMembership}
                    className="flex w-full items-center justify-center rounded-2xl border border-destructive/20 bg-destructive/5 py-4 text-sm font-bold text-destructive transition-all hover:bg-destructive hover:text-destructive-foreground disabled:opacity-50"
                  >
                    {changingMembership ? 'Saliendo...' : 'Salir de la Lista'}
                  </button>
                </div>
              )}

              {canManageMembers && (
                <div className="pt-10 space-y-4">
                  <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-destructive/80">Zona de Riesgo</span>
                  <button
                    onClick={() => deleteList()}
                    className="flex w-full items-center justify-center rounded-2xl border border-destructive/20 bg-destructive/5 py-4 text-sm font-bold text-destructive transition-all hover:bg-destructive hover:text-destructive-foreground"
                  >
                    Eliminar Lista Permanentemente
                  </button>
                </div>
              )}
            </section>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-center space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
             <div className="h-24 w-24 flex items-center justify-center rounded-4xl bg-accent/60 text-accent-foreground ring-1 ring-accent/40">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor" className="w-12 h-12">
                <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6a7.5 7.5 0 107.5 7.5h-7.5V6z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 10.5H21A7.5 7.5 0 0013.5 3v7.5z" />
              </svg>
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-foreground tracking-tight">Estamos preparando tus datos</h2>
              <p className="text-muted-foreground text-sm max-w-xs mx-auto">Pronto podrás visualizar informes detallados sobre tus hábitos de compra y ahorro.</p>
            </div>
          </div>
        )}
      </div>

      <PullToRefreshIndicator {...pullToRefresh} />
      {!showAddProduct && <Toast message={successMessage} />}
      <UndoToast entryId={undoToast.entry?.id} message={undoToast.entry?.message} onUndo={undoToast.undo} />

      <FloatingActionButton
        visible={!showAddProduct}
        ariaLabel="Añadir producto"
        onClick={openAddProduct}
      />

      <AddProductModal
        open={showAddProduct}
        products={products}
        filteredProducts={filteredProducts}
        items={visibleItems}
        habits={habits}
        message={successMessage}
        productSearch={productSearch}
        setProductSearch={setProductSearch}
        quickProductPrice={quickProductPrice}
        setQuickProductPrice={setQuickProductPrice}
        newProduct={newProduct}
        setNewProduct={setNewProduct}
        onClose={() => {
          setShowAddProduct(false)
          setProductSearch('')
        }}
        onAdd={addProduct}
        onReduce={reduceProduct}
        onAddEntries={addEntries}
        onCreate={createProductWithValues}
      />

      {detailItem && itemDetail && (
        <ListItemDetailModal
          key={detailItem.id}
          item={detailItem}
          origin={itemDetail.origin}
          onClose={closeItemDetail}
          onChangePrice={updatePrice}
          onChangeDescription={products.some((product) => product.id === detailItem.product_id) ? updateDescription : undefined}
          onChangeCategory={products.some((product) => product.id === detailItem.product_id) ? updateCategory : undefined}
          onRemove={(item) => {
            // First back into its row, then out as with a swipe.
            afterItemDetailRef.current = () => swipeRemoveItem(item)
            dismissItemDetail()
          }}
          dismissed={itemDetail.dismissed}
        />
      )}
    </main>
    </ListPageTransition>
  )
}
