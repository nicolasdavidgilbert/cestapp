'use client'

import { useMemo, useSyncExternalStore } from 'react'
import { savedListIds, subscribeToSavedLists } from '@/src/features/offline/services/offlineStorage'

/** Ids of the lists kept on this device, which open without a connection. */
export function useSavedLists(userId?: string) {
  // As text, so that the value only changes when the lists do.
  const ids = useSyncExternalStore(
    subscribeToSavedLists,
    () => (userId ? savedListIds(userId).sort().join() : ''),
    () => ''
  )
  return useMemo(() => new Set(ids ? ids.split(',') : []), [ids])
}
