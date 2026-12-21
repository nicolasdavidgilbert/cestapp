'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

type UndoEntry = {
  id: number
  message: string
  /** Puts things back as they were. */
  onUndo: () => void
  /** Makes the change final: when the toast expires, is replaced, or the page goes away. */
  onCommit?: () => void
}

const UNDO_MS = 4500

/**
 * One undo toast at a time. A change shown here can be undone until the
 * toast goes away; then `onCommit` runs (for a deferred delete, the delete).
 * A new toast commits the previous one, and so does leaving the page.
 */
export function useUndoToast(durationMs = UNDO_MS) {
  const [entry, setEntry] = useState<UndoEntry | null>(null)
  const entryRef = useRef<UndoEntry | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const nextIdRef = useRef(1)

  const clearTimer = () => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = null
  }

  const commit = useCallback(() => {
    clearTimer()
    const current = entryRef.current
    entryRef.current = null
    setEntry(null)
    current?.onCommit?.()
  }, [])

  const show = useCallback(
    (message: string, actions: { onUndo: () => void; onCommit?: () => void }) => {
      commit()
      const next = { id: nextIdRef.current++, message, ...actions }
      entryRef.current = next
      setEntry(next)
      timerRef.current = setTimeout(commit, durationMs)
    },
    [commit, durationMs]
  )

  const undo = useCallback(() => {
    clearTimer()
    const current = entryRef.current
    entryRef.current = null
    setEntry(null)
    current?.onUndo()
  }, [])

  // Leaving the page (navigation, closing the tab or the app) makes it final.
  useEffect(() => {
    window.addEventListener('pagehide', commit)
    return () => {
      window.removeEventListener('pagehide', commit)
      commit()
    }
  }, [commit])

  return { entry, show, undo, dismiss: commit }
}
