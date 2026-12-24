'use client'

import { useState, useCallback, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import MobileDashboardNav from '@/src/layout/MobileDashboardNav'
import { AccountDeletionBanner } from '@/src/features/dashboard/components/AccountDeletionBanner'
import { CreateListModal } from '@/src/features/dashboard/components/CreateListModal'
import { ListQuickActionsSheet } from '@/src/features/dashboard/components/ListQuickActionsSheet'
import { Toast } from '@/src/components/atoms/Toast'
import { PullToRefreshIndicator } from '@/src/components/atoms/PullToRefreshIndicator'
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh'
import { deleteShoppingList, fetchListShareMembers, publishUserListsRealtimeEvent } from '@/src/features/dashboard/services/listDetailService'
import { useTimedValue } from '@/src/hooks/useTimedValue'
import { ListPageTransition } from '@/src/components/atoms/ListPageTransition'
import { DashboardListCard } from '@/src/features/dashboard/components/DashboardListCard'
import { FloatingActionButton } from '@/src/components/atoms/FloatingActionButton'
import { DragHandle } from '@/src/components/atoms/DragHandle'
import { LongPressArea } from '@/src/components/atoms/LongPressArea'
import { EmptyState, InlineAlert, ProtectedPageLoader } from '@/src/components/atoms/AsyncPageState'
import { CollectionPageHeader } from '@/src/components/organisms/CollectionPageHeader'
import type { DashboardList, ShoppingList, ShoppingListShare } from '@/src/features/dashboard/types'
import type { CollectionLoadResult } from '@/src/types/collection'
import { createShoppingList, duplicateShoppingList, fetchListShares, fetchOwnLists, fetchSharedLists, fetchUserListPositions, mergeDashboardLists, publishDashboardListEvent, reconcileLists, sortDashboardLists } from '@/src/features/dashboard/services/listsService'
import { useDashboardListsRealtime } from '@/src/features/dashboard/hooks/useDashboardListsRealtime'
import { useDashboardListsDerivedState } from '@/src/features/dashboard/hooks/useDashboardListsDerivedState'
import { useCachedCollection } from '@/src/hooks/useCachedCollection'
import { isOfflineError } from '@/src/features/offline/services/connectivity'
import type { ListChange, PendingOp } from '@/src/features/offline/types'
import { applyPendingLists } from '@/src/features/offline/services/pendingOps'
import { allLocalOpsSince, enqueueItemChange } from '@/src/features/offline/services/syncEngine'
import { LISTS_CACHE_LEGACY_KEY, LISTS_CACHE_PREFIX } from '@/src/utils/localCache'
import { downloadLists } from '@/src/features/offline/services/listDownloads'
import { useSavedLists } from '@/src/features/offline/hooks/useSavedLists'
import { useSyncStatus } from '@/src/features/offline/hooks/useSyncStatus'
import { useSortable } from '@/src/hooks/useSortable'
import { useProtectedUser } from '@/src/hooks/useProtectedUser'

const LISTS_MIN_REFETCH_GAP_MS = 8 * 1000

export default function DashboardPage() {
  const router = useRouter()
  const { user, loading: authLoading, refreshUser } = useProtectedUser()
  const [search, setSearch] = useState('')
  const [newListName, setNewListName] = useState('')
  const [creating, setCreating] = useState(false)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [quickActionsList, setQuickActionsList] = useState<DashboardList | null>(null)
  const [quickActionBusy, setQuickActionBusy] = useState(false)
  const { value: successMessage, show: showSuccess } = useTimedValue('', 1800)
  const closeQuickActions = useCallback(() => setQuickActionsList(null), [])
  const fetchDashboardLists = useCallback(async (userId: string): Promise<CollectionLoadResult<DashboardList>> => {
    const startedAt = Date.now()
    const { data: ownLists, error: ownError } = await fetchOwnLists(userId)

    if (ownError) {
      return { error: ownError }
    }

    const { data: shares, error: sharesError } = await fetchListShares(userId)
    const ownedLists = (ownLists || []).map((list) => ({ ...list, access: 'owner' as const }))

    if (sharesError) {
      if (isOfflineError(sharesError)) return { error: sharesError }
      return { data: ownedLists, error: sharesError }
    }

    const ownListIds = new Set((ownLists || []).map((list) => list.id))
    const sharedShares = (shares as ShoppingListShare[]).filter(
      (share) => !ownListIds.has(share.list_id)
    )

    let sharedLists: ShoppingList[] = []
    if (sharedShares.length > 0) {
      const sharedIds = Array.from(new Set(sharedShares.map((share) => share.list_id)))
      const { data, error: sharedError } = await fetchSharedLists(sharedIds)

      if (sharedError) {
        if (isOfflineError(sharedError)) return { error: sharedError }
        return {
          data: mergeDashboardLists(ownLists || [], (shares as ShoppingListShare[]) || [], []),
          error: sharedError,
        }
      } else {
        sharedLists = data || []
      }
    }

    const mergedLists = mergeDashboardLists(ownLists || [], (shares as ShoppingListShare[]) || [], sharedLists)

    // The user's own order. If it cannot be read the lists keep the default order.
    const { data: positionRows, error: positionsError } = await fetchUserListPositions()
    if (positionsError && isOfflineError(positionsError)) return { error: positionsError }
    const positions = new Map((positionRows || []).map((row) => [row.list_id as string, row.position as number]))

    // Changes not sent yet, or sent while this was loading, stay on top.
    const lists = applyPendingLists(sortDashboardLists(mergedLists, positions), allLocalOpsSince(startedAt))
    void downloadLists(userId, lists)
    return { data: lists }
  }, [])

  const {
    items: lists,
    setItems: setLists,
    loading,
    error,
    setError,
    reload: loadLists,
  } = useCachedCollection<DashboardList>({
    userId: user?.id,
    cachePrefix: LISTS_CACHE_PREFIX,
    legacyValueKey: LISTS_CACHE_LEGACY_KEY,
    minRefetchGapMs: LISTS_MIN_REFETCH_GAP_MS,
    load: fetchDashboardLists,
    reconcile: reconcileLists,
    refreshUser,
  })

  // Changes recovered from the second copy, or that did not reach this page's copy.
  useEffect(() => {
    if (user?.id) setLists((current) => applyPendingLists(current, allLocalOpsSince(Infinity)))
  }, [setLists, user?.id])

  const refreshLists = useCallback(() => loadLists({ force: true, keepCurrentUI: true }), [loadLists])
  const pullToRefresh = usePullToRefresh(refreshLists, { disabled: showCreateModal })

  const handleDashboardListsChanged = useCallback(() => {
    void loadLists({ keepCurrentUI: true })
  }, [loadLists])

  useDashboardListsRealtime({
    userId: user?.id,
    onListsChanged: handleDashboardListsChanged,
  })

  async function createList(e: React.FormEvent) {
    e.preventDefault()
    if (!user || !newListName.trim()) return

    setCreating(true)
    setError('')

    const { data, error: createError } = await createShoppingList(newListName.trim(), user.id)

    if (createError) {
      setError(createError.message)
      setCreating(false)
      // The message is on the page, behind the dialog. The name typed is kept.
      setShowCreateModal(false)
      return
    }

    setNewListName('')
    setCreating(false)
    setShowCreateModal(false)
    if (data?.id) {
      await publishDashboardListEvent(user.id, data.id, 'created')
      router.push(`/dashboard/${data.id}`)
    } else {
      void loadLists({ force: true })
    }
  }

  const { offline } = useSyncStatus()
  const savedLists = useSavedLists(user?.id)
  const availabilityOf = (listId: string) => {
    const saved = savedLists.has(listId)
    return { saved, unavailable: offline && !saved }
  }
  // Every quick action of a list that is not on the device needs the connection.
  const openQuickActions = (list: DashboardList) => {
    if (!availabilityOf(list.id).unavailable) setQuickActionsList(list)
  }

  const { filteredLists } = useDashboardListsDerivedState({ lists, search })

  function saveListChange(change: Pick<PendingOp, 'listId' | 'itemId'> & ListChange) {
    setError('')
    const saved = enqueueItemChange({ ...change, productId: '' })
    if (!saved) setError('No se pudo guardar el cambio: no queda espacio en este dispositivo.')
    else setLists((current) => applyPendingLists(current, allLocalOpsSince(Infinity)))
    return saved
  }

  function renameListQuick(list: DashboardList, name: string) {
    if (!saveListChange({ type: 'rename', name, listId: list.id, itemId: list.id })) return
    setQuickActionsList(null)
    showSuccess('Lista renombrada')
  }

  async function duplicateListQuick(list: DashboardList) {
    if (!user) return
    setQuickActionBusy(true)
    setError('')
    const { data, error: duplicateError } = await duplicateShoppingList(list, user.id)
    setQuickActionBusy(false)
    if (duplicateError || !data) {
      setError(duplicateError?.message ?? 'No se pudo duplicar la lista.')
      return
    }
    setQuickActionsList(null)
    showSuccess('Lista duplicada')
    await publishDashboardListEvent(user.id, data.id, 'created')
    void loadLists({ force: true, keepCurrentUI: true })
  }

  async function deleteListQuick(list: DashboardList) {
    if (!window.confirm(`¿Eliminar la lista «${list.name}»?`)) return
    setQuickActionBusy(true)
    setError('')
    // Members are read before the delete, which removes their access.
    const { data: members } = await fetchListShareMembers(list.id)
    const { error: deleteError } = await deleteShoppingList(list.id)
    setQuickActionBusy(false)
    if (deleteError) {
      setError(deleteError.message)
      return
    }
    setLists((current) => current.filter((currentList) => currentList.id !== list.id))
    setQuickActionsList(null)
    showSuccess('Lista eliminada')
    const memberIds = ((members as { user_id?: string }[] | null) ?? []).flatMap((member) => (member.user_id ? [member.user_id] : []))
    await Promise.allSettled([
      user ? publishDashboardListEvent(user.id, list.id, 'deleted') : Promise.resolve(),
      ...memberIds.map((memberId) => publishUserListsRealtimeEvent(memberId, list.id, 'deleted', user?.id)),
    ])
  }

  // Reordering is off while searching: only part of the lists is on screen.
  const searching = search.trim().length > 0
  const listIds = useMemo(() => lists.map((list) => list.id), [lists])
  const listsById = useMemo(() => new Map(lists.map((list) => [list.id, list])), [lists])
  const reorderLists = (orderedIds: string[]) => {
    saveListChange({ type: 'lists-order', orderedIds, listId: '', itemId: '' })
  }
  const sortableLists = useSortable({
    ids: listIds,
    onReorder: reorderLists,
    disabled: searching,
  })

  if (authLoading || !user) {
    return <ProtectedPageLoader label="Sincronizando listas" />
  }

  return (
    <ListPageTransition>
      <main className="min-h-safe-screen w-full px-4 sm:px-6 py-8 pb-40">
        <div className="mx-auto w-full max-w-4xl space-y-10">
          {user ? <AccountDeletionBanner userId={user.id} /> : null}
          <CollectionPageHeader
            eyebrow="Tu Centro de Control"
            title="Mis Listas"
            search={search}
            searchPlaceholder="Busca por nombre de lista..."
            onSearchChange={setSearch}
            onCreate={() => setShowCreateModal(true)}
          />

          <InlineAlert message={error} />

          {loading && lists.length === 0 ? (
            <section className="grid gap-6 sm:grid-cols-2">
              {[0, 1, 2, 3].map((skeleton) => (
                <div
                  key={skeleton}
                  className="h-40 animate-pulse rounded-4xl border border-border bg-muted/20"
                />
              ))}
            </section>
          ) : filteredLists.length === 0 ? (
            <EmptyState
              icon={
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-10 h-10">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v6m3-3H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              }
              title={lists.length === 0 ? 'Todavía no tienes listas' : 'Sin resultados'}
              description={lists.length === 0
                ? 'Comienza creando tu primera lista de la compra ahora mismo.'
                : 'Prueba con otros términos de búsqueda.'}
              actionLabel={lists.length === 0 ? 'Crear mi primera lista' : undefined}
              onAction={lists.length === 0 ? () => setShowCreateModal(true) : undefined}
            />
          ) : (
            <section className="grid gap-6 sm:grid-cols-2">
              {searching
                ? filteredLists.map((list) => (
                    <LongPressArea key={list.id} onLongPress={() => openQuickActions(list)}>
                      <DashboardListCard list={list} {...availabilityOf(list.id)} />
                    </LongPressArea>
                  ))
                : sortableLists.order.map((id) => {
                    const list = listsById.get(id)
                    if (!list) return null
                    return (
                      // Long press opens the quick actions; long press and move drags the card.
                      <LongPressArea
                        key={id}
                        ref={sortableLists.getItemRef(id)}
                        onLongPress={() => openQuickActions(list)}
                        onDragStart={(origin, current) => {
                          setQuickActionsList(null)
                          sortableLists.startDrag(id, origin, current)
                        }}
                        className="relative"
                      >
                        <DashboardListCard list={list} {...availabilityOf(list.id)} />
                        {/* Over the card's left padding, outside the link. */}
                        <DragHandle
                          handleProps={sortableLists.getHandleProps(id)}
                          label={`Reordenar la lista ${list.name}`}
                          dragging={sortableLists.draggingId === id}
                          className="absolute top-1/2 left-0 -translate-y-1/2"
                        />
                      </LongPressArea>
                    )
                  })}
            </section>
          )}
        </div>
      </main>

      <FloatingActionButton
        visible={!showCreateModal}
        ariaLabel="Crear lista nueva"
        onClick={() => setShowCreateModal(true)}
        className="bottom-[calc(var(--safe-bottom)+7rem)]! z-60!"
      />

      {quickActionsList && (
        <ListQuickActionsSheet
          key={quickActionsList.id}
          list={quickActionsList}
          busy={quickActionBusy}
          onClose={closeQuickActions}
          onOpen={() => router.push(`/dashboard/${quickActionsList.id}`, { transitionTypes: ['list-open'] })}
          onShare={() => router.push(`/dashboard/${quickActionsList.id}#gestion`)}
          onDuplicate={() => void duplicateListQuick(quickActionsList)}
          onRename={(name) => renameListQuick(quickActionsList, name)}
          onDelete={() => void deleteListQuick(quickActionsList)}
        />
      )}
      <PullToRefreshIndicator {...pullToRefresh} />
      <Toast message={successMessage} />

      <CreateListModal
        open={showCreateModal}
        creating={creating}
        listName={newListName}
        onListNameChange={setNewListName}
        onClose={() => setShowCreateModal(false)}
        onSubmit={createList}
      />

      <MobileDashboardNav />
    </ListPageTransition>
  )
}
