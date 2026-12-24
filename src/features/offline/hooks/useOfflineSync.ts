'use client'

import { useEffect } from 'react'
import { getCurrentAccessToken } from '@/src/services/supabase'
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/src/services/supabaseConfig'
import { isReachable, noteOffline, setReachable, subscribeToConnectivity, trackedFetch } from '@/src/features/offline/services/connectivity'
import { type SaveTheme, flushPendingOps, getSyncStatus, requestSyncReload, startSync, subscribeToSyncStatus, updateSyncStatus } from '@/src/features/offline/services/syncEngine'
import type { RefreshResult } from '@/src/types/auth'

const PROBE_INTERVAL_MS = 5_000

/** Asks the backend for anything, only to know whether there is a connection. */
async function probeConnection() {
  try {
    await trackedFetch(`${SUPABASE_URL}/auth/v1/health`, { cache: 'no-store', headers: { apikey: SUPABASE_PUBLISHABLE_KEY } })
  } catch {
    // trackedFetch has already noted it.
  }
  return isReachable()
}

/**
 * Keeps the app going without a connection: notices when it is lost, looks for
 * it while the app is on screen and, once back, renews the session, sends the
 * waiting changes and has the screens reload.
 */
type OfflineSyncOptions = { userId?: string; refreshSession: () => Promise<RefreshResult>; saveTheme: SaveTheme }

export function useOfflineSync({ userId, refreshSession, saveTheme }: OfflineSyncOptions) {
  useEffect(() => {
    if (!userId) return

    let stopped = false
    let recovering = false
    let wasOffline = !isReachable() || !getCurrentAccessToken()
    const stopSync = startSync({ userId, refreshSession: async () => (await refreshSession()).ok, saveTheme })

    const recover = async () => {
      if (stopped || recovering || !wasOffline || document.visibilityState !== 'visible') return
      recovering = true
      try {
        if (!(await probeConnection())) return
        const session = await refreshSession()
        if (stopped || !session.ok) return
        wasOffline = false
        updateSyncStatus()
        await flushPendingOps()
        if (!stopped) requestSyncReload()
      } finally {
        recovering = false
      }
    }

    const onOffline = () => {
      wasOffline = true
      setReachable(false)
    }
    const onOnline = () => {
      void recover()
    }
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      if (wasOffline) void recover()
      else if (getSyncStatus().pending > 0) void flushPendingOps()
    }
    const unsubscribe = subscribeToConnectivity(() => {
      if (!isReachable()) wasOffline = true
      // A request got through before the next check.
      else if (wasOffline) void recover()
    })
    const timer = window.setInterval(() => void recover(), PROBE_INTERVAL_MS)
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)
    document.addEventListener('visibilitychange', onVisible)
    if (wasOffline) void recover()

    return () => {
      stopped = true
      stopSync()
      unsubscribe()
      window.clearInterval(timer)
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refreshSession, saveTheme, userId])

  // With no connection the next page and the service worker do not wait for a dead signal.
  useEffect(() => {
    if (!userId) return
    let told: boolean | undefined
    const tell = () => {
      const { offline } = getSyncStatus()
      if (told === offline) return
      told = offline
      noteOffline(offline)
      navigator.serviceWorker?.controller?.postMessage(offline ? 'offline' : 'online')
    }
    tell()
    return subscribeToSyncStatus(tell)
  }, [userId])

  // The pages themselves, saved on the device so the app opens with no network.
  useEffect(() => {
    if (!userId || process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => registration.active?.postMessage('save-pages'))
      .catch(() => undefined)
  }, [userId])
}
