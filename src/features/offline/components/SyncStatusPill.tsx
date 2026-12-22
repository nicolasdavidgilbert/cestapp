'use client'

import { useEffect } from 'react'
import { useSyncStatus } from '@/src/features/offline/hooks/useSyncStatus'
import { clearSyncNotice } from '@/src/features/offline/services/syncEngine'

const NOTICE_MS = 6_000

function changes(count: number) {
  return count === 1 ? '1 cambio' : `${count} cambios`
}

/** Small notice at the top: no connection, changes waiting, or a change that was refused. */
export function SyncStatusPill() {
  const { offline, pending, notice } = useSyncStatus()

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(clearSyncNotice, NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [notice])

  const message = notice
    ? notice
    : offline
      ? pending > 0
        ? `Sin conexión · ${changes(pending)} por enviar`
        : 'Sin conexión'
      : pending > 0
        ? `Enviando ${changes(pending)}…`
        : ''
  if (!message) return null

  // "Enviando" waits a moment: with a good connection it is over before being read.
  const delayed = !notice && !offline
  return (
    <div
      role="status"
      className={`pointer-events-none fixed top-[calc(var(--safe-top)+0.25rem)] left-1/2 z-70 flex w-max max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-muted px-3 py-1 text-[11px] font-bold text-foreground shadow-lg ${delayed ? 'animate-late-in' : ''}`}
    >
      <span className={`size-2 shrink-0 rounded-full ${notice ? 'bg-destructive' : offline ? 'bg-secondary' : 'bg-primary'}`} aria-hidden="true" />
      {message}
    </div>
  )
}
