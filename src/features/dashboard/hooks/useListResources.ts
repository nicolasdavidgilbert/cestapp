'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { InviteLink, ListItem, ShoppingList, ShoppingListShare } from '@/src/features/dashboard/types'
import type { ProductSummary } from '@/src/types/product'
import {
  fetchActiveInviteLinks,
  fetchListById,
  fetchListItems,
  fetchListMembership,
  fetchListShareMembers,
  fetchOwnListProducts,
  fetchVisibleListProducts,
} from '@/src/features/dashboard/services/listDetailService'
import { isOfflineError } from '@/src/features/offline/services/connectivity'
import { attachProducts } from '@/src/features/offline/services/listDownloads'
import { readListSnapshot, readProducts, removeListSnapshot, writeListSnapshot, writeProducts } from '@/src/features/offline/services/offlineStorage'
import { applyPendingLists, applyPendingOps, applyPendingProducts } from '@/src/features/offline/services/pendingOps'
import { isListUnsent, localOpsSince, subscribeToSyncReload } from '@/src/features/offline/services/syncEngine'

export function useListResources({ listId, userId }: { listId: string; userId?: string }) {
  // Coming from another page of the app the user is known: what is saved shows
  // from the first moment, which the transition between pages needs.
  const [saved] = useState(() => (userId ? readListSnapshot(userId, listId) : null))
  const [list, setList] = useState<ShoppingList | null>(saved?.list ?? null)
  const [items, setItems] = useState<ListItem[]>(() => (saved ? applyPendingOps(saved.items, localOpsSince(listId, Infinity)) : []))
  const [products, setProducts] = useState<ProductSummary[]>(() =>
    saved && userId ? applyPendingProducts(readProducts(userId) ?? [], localOpsSince(listId, Infinity)) : []
  )
  const [members, setMembers] = useState<ShoppingListShare[]>([])
  const [inviteLinks, setInviteLinks] = useState<InviteLink[]>([])
  const [listNameDraft, setListNameDraft] = useState(saved?.list.name ?? '')
  const [loading, setLoading] = useState(!saved)
  const [loadingInviteLinks, setLoadingInviteLinks] = useState(false)
  const [error, setError] = useState('')

  // Something to show already: a failed reload then keeps it, with no error.
  const hasDataRef = useRef(Boolean(saved))

  const canManageMembers = list?.owner_id === userId

  const loadMembers = useCallback(async () => {
    if (isListUnsent(listId)) return
    const { data, error: membersError } = await fetchListShareMembers(listId)

    if (membersError) {
      if (!isOfflineError(membersError)) setError(membersError.message)
      return
    }

    setMembers((data as ShoppingListShare[]) || [])
  }, [listId])

  const loadInviteLinks = useCallback(async () => {
    if (!canManageMembers || isListUnsent(listId)) {
      setInviteLinks([])
      return
    }

    setLoadingInviteLinks(true)
    const { data, error: inviteError } = await fetchActiveInviteLinks(listId)

    if (inviteError) {
      if (!isOfflineError(inviteError)) setError(inviteError.message)
      setLoadingInviteLinks(false)
      return
    }

    setInviteLinks((data as InviteLink[]) || [])
    setLoadingInviteLinks(false)
  }, [canManageMembers, listId])

  const loadData = useCallback(async () => {
    if (!userId) return
    setError('')
    // Made on this device and not sent yet: for the server it does not exist, and here it is complete.
    if (isListUnsent(listId)) {
      const saved = hasDataRef.current ? null : readListSnapshot(userId, listId)
      if (saved) {
        hasDataRef.current = true
        setList(saved.list)
        setListNameDraft(saved.list.name)
        setItems(applyPendingOps(saved.items, localOpsSince(listId, Infinity)))
      }
      setLoading(false)
      return
    }
    const startedAt = Date.now()

    const failOffline = () => {
      if (!hasDataRef.current) setError('Esta lista no está guardada en este dispositivo. Conéctate a internet para verla.')
      setLoading(false)
    }
    const failWithoutAccess = (message: string) => {
      removeListSnapshot(userId, listId)
      hasDataRef.current = false
      setList(null)
      setItems([])
      setError(message)
      setLoading(false)
    }

    const [listRes, itemsRes, ownProductsRes] = await Promise.all([
      fetchListById(listId),
      fetchListItems(listId),
      fetchOwnListProducts(userId),
    ])

    const firstError = listRes.error ?? itemsRes.error ?? ownProductsRes.error
    if (firstError) {
      if (isOfflineError(firstError)) return failOffline()
      if (listRes.error?.code === 'PGRST116') return failWithoutAccess('Esta lista ya no existe o no tienes acceso.')
      setError(firstError.message)
      setLoading(false)
      return
    }

    if (!listRes.data) {
      setError('No se encontró la lista.')
      setLoading(false)
      return
    }

    if (listRes.data.owner_id !== userId) {
      const { data: membership, error: membershipError } = await fetchListMembership(listId, userId)

      if (membershipError && isOfflineError(membershipError)) return failOffline()
      if (!membership) return failWithoutAccess('No tienes permisos para ver esta lista.')
    }

    let listProducts: ProductSummary[] = []
    if ((itemsRes.data || []).length > 0) {
      const { data: listProductsData, error: listProductsError } = await fetchVisibleListProducts(listId)

      if (listProductsError) {
        if (isOfflineError(listProductsError)) return failOffline()
        setError(listProductsError.message)
        setLoading(false)
        return
      }

      listProducts = (listProductsData as ProductSummary[]) || []
    }

    const [nextList] = applyPendingLists([listRes.data as ShoppingList], localOpsSince(listId, startedAt)).filter((candidate) => candidate.id === listId)
    if (!nextList) return failWithoutAccess('Esta lista ya no existe o no tienes acceso.')
    hasDataRef.current = true
    setList(nextList)
    setListNameDraft(nextList.name)
    // Changes not sent yet, or sent while this was loading, stay on top.
    setItems(applyPendingOps(attachProducts((itemsRes.data as ListItem[]) || [], listProducts), localOpsSince(listId, startedAt)))
    const ownProducts = applyPendingProducts((ownProductsRes.data as ProductSummary[]) || [], localOpsSince(listId, startedAt))
    setProducts(ownProducts)
    writeProducts(userId, ownProducts)
    setLoading(false)
  }, [listId, userId])

  // First what is saved on the device, then the current data.
  useEffect(() => {
    if (!userId || !listId) return
    queueMicrotask(() => {
      const saved = readListSnapshot(userId, listId)
      if (saved) {
        hasDataRef.current = true
        setList(saved.list)
        setListNameDraft(saved.list.name)
        setItems(applyPendingOps(saved.items, localOpsSince(listId, Infinity)))
        setProducts(applyPendingProducts(readProducts(userId) ?? [], localOpsSince(listId, Infinity)))
        setLoading(false)
      }
      void loadData()
    })
  }, [listId, loadData, userId])

  useEffect(
    () =>
      subscribeToSyncReload(() => {
        setItems((current) => applyPendingOps(current, localOpsSince(listId, Infinity)))
        void loadData()
        if (canManageMembers) {
          void loadMembers()
          void loadInviteLinks()
        }
      }),
    [canManageMembers, listId, loadData, loadInviteLinks, loadMembers]
  )

  useEffect(() => {
    if (!userId || !list || list.id !== listId) return
    writeListSnapshot(userId, { list, items })
  }, [items, list, listId, userId])

  useEffect(() => {
    if (!canManageMembers) return
    queueMicrotask(() => {
      void loadMembers()
      void loadInviteLinks()
    })
  }, [canManageMembers, loadInviteLinks, loadMembers])

  return {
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
    setInviteLinks,
    setItems,
    setList,
    setListNameDraft,
    setMembers,
    setProducts,
  }
}
