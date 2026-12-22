'use client'

import { useSyncExternalStore } from 'react'
import { getServerSyncStatus, getSyncStatus, subscribeToSyncStatus } from '@/src/features/offline/services/syncEngine'

export function useSyncStatus() {
  return useSyncExternalStore(subscribeToSyncStatus, getSyncStatus, getServerSyncStatus)
}
