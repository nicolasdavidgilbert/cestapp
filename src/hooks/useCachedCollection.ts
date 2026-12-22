'use client'

import { useCallback, useEffect, useRef, useState, type SetStateAction } from 'react'
import type {
  CollectionLoadOptions,
  CollectionLoadResult,
  CollectionUpdater,
} from '@/src/types/collection'
import { isAuthError } from '@/src/utils/authErrors'
import { isOfflineError } from '@/src/features/offline/services/connectivity'
import { subscribeToSyncReload } from '@/src/features/offline/services/syncEngine'
import { readLocalCache, writeLocalCache } from '@/src/utils/localCache'

type UseCachedCollectionOptions<T> = {
  userId?: string
  cachePrefix: string
  legacyValueKey?: string
  minRefetchGapMs: number
  load: (userId: string) => Promise<CollectionLoadResult<T>>
  reconcile: (previous: T[], incoming: T[]) => T[]
  refreshUser: () => Promise<void>
}

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : typeof (error as { message?: unknown } | null)?.message === 'string'
      ? (error as { message: string }).message
      : 'No se pudieron cargar los datos.'
}

export function useCachedCollection<T>({
  userId,
  cachePrefix,
  legacyValueKey,
  minRefetchGapMs,
  load,
  reconcile,
  refreshUser,
}: UseCachedCollectionOptions<T>) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const lastFetchAtRef = useRef(0)
  const activeUserIdRef = useRef(userId)

  activeUserIdRef.current = userId

  const cacheKey = userId ? cachePrefix + userId : undefined
  // Coming from another page of the app the user is known: the saved copy shows
  // from the first moment, which the transition between pages needs.
  const [items, setItemsState] = useState<T[]>(() => (cacheKey && readLocalCache<T[]>(cacheKey, legacyValueKey)) || [])
  const previousCacheKeyRef = useRef(cacheKey ?? null)

  const writeCache = useCallback((nextItems: T[]) => {
    if (cacheKey) writeLocalCache(cacheKey, nextItems, legacyValueKey)
  }, [cacheKey, legacyValueKey])

  const setItems: CollectionUpdater<T> = useCallback((value: SetStateAction<T[]>) => {
    setItemsState((previous) => {
      const nextItems = typeof value === 'function'
        ? (value as (current: T[]) => T[])(previous)
        : value
      writeCache(nextItems)
      return nextItems
    })
  }, [writeCache])

  // With no connection the saved copy is enough; without one, say why it is empty.
  const describeError = useCallback((loadError: unknown) => {
    if (!isOfflineError(loadError)) return errorMessage(loadError)
    const saved = cacheKey ? readLocalCache<T[]>(cacheKey, legacyValueKey) : null
    return saved ? '' : 'Conéctate a internet para descargar estos datos en este dispositivo.'
  }, [cacheKey, legacyValueKey])

  const applyItems = useCallback((incoming: T[]) => {
    setItemsState((previous) => {
      const nextItems = reconcile(previous, incoming)
      if (nextItems !== previous) writeCache(nextItems)
      return nextItems
    })
  }, [reconcile, writeCache])

  const reload = useCallback(async (options?: CollectionLoadOptions) => {
    if (!userId) return

    const force = options?.force ?? false
    const keepCurrentUI = options?.keepCurrentUI ?? false
    const now = Date.now()
    if (!force && now - lastFetchAtRef.current < minRefetchGapMs) return
    lastFetchAtRef.current = now
    if (!keepCurrentUI) setLoading(true)

    try {
      let result = await load(userId)
      if (result.error && isAuthError(result.error)) {
        await refreshUser()
        lastFetchAtRef.current = Date.now()
        result = await load(userId)
      }

      if (activeUserIdRef.current !== userId) return

      // A failed load says nothing about the data: what was on screen stays.
      if (result.data) applyItems(result.data)
      setError(result.error ? describeError(result.error) : '')
    } catch (loadError) {
      if (activeUserIdRef.current === userId) {
        setError(describeError(loadError))
      }
    } finally {
      if (activeUserIdRef.current === userId) setLoading(false)
    }
  }, [applyItems, describeError, load, minRefetchGapMs, refreshUser, userId])

  useEffect(() => {
    if (previousCacheKeyRef.current !== cacheKey) {
      previousCacheKeyRef.current = cacheKey ?? null
      lastFetchAtRef.current = 0
      setItemsState([])
      setError('')
    }

    if (!userId || !cacheKey) {
      setLoading(true)
      return
    }

    const cachedItems = readLocalCache<T[]>(cacheKey, legacyValueKey)
    if (cachedItems) applyItems(cachedItems)

    queueMicrotask(() => {
      void reload({ force: true, keepCurrentUI: Boolean(cachedItems) })
    })
  }, [applyItems, cacheKey, legacyValueKey, reload, userId])

  useEffect(() => subscribeToSyncReload(() => void reload({ force: true, keepCurrentUI: true })), [reload])

  return {
    items,
    setItems,
    applyItems,
    loading,
    error,
    setError,
    reload,
  }
}
