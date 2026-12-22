'use client'

import { useMemo, useSyncExternalStore } from 'react'
import { isAppSaved, subscribeToAppSaved } from '@/src/features/offline/services/appShell'
import { savedListIds, subscribeToSavedLists } from '@/src/features/offline/services/offlineStorage'

/** Ids of the lists that open without a connection: their data and the app itself are on this device. */
export function useSavedLists(userId?: string) {
  // As text, so that the value only changes when the lists do.
  const ids = useSyncExternalStore(
    subscribeToSavedLists,
    () => (userId ? savedListIds(userId).sort().join() : ''),
    () => ''
  )
  const appSaved = useSyncExternalStore(subscribeToAppSaved, isAppSaved, () => false)
  return useMemo(() => new Set(appSaved && ids ? ids.split(',') : []), [appSaved, ids])
}
