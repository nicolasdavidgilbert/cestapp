'use client'

import { useCallback, useEffect, useRef } from 'react'
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react'

type LongPressOptions = {
  /** Milliseconds the pointer must stay down before the press fires. */
  delay?: number
  /** Pixels the pointer may drift (e.g. while starting a scroll) before the press is cancelled. */
  moveTolerance?: number
}

/**
 * Detects a long press on an element with Pointer Events, so it works with
 * touch, mouse and pen. While a press is armed the click that follows the
 * release is swallowed, so buttons inside the element do not also fire.
 */
export function useLongPress<T extends HTMLElement>(
  onLongPress: (element: T) => void,
  { delay = 450, moveTolerance = 10 }: LongPressOptions = {}
) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const startRef = useRef<{ x: number; y: number } | null>(null)
  const firedRef = useRef(false)
  const callbackRef = useRef(onLongPress)

  useEffect(() => {
    callbackRef.current = onLongPress
  }, [onLongPress])

  const clear = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = null
    startRef.current = null
  }, [])

  useEffect(() => clear, [clear])

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<T>) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      firedRef.current = false
      startRef.current = { x: event.clientX, y: event.clientY }
      const element = event.currentTarget
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        startRef.current = null
        firedRef.current = true
        navigator.vibrate?.(12)
        callbackRef.current(element)
      }, delay)
    },
    [delay]
  )

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<T>) => {
      const start = startRef.current
      if (!start) return
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > moveTolerance) clear()
    },
    [clear, moveTolerance]
  )

  const onClickCapture = useCallback((event: ReactMouseEvent<T>) => {
    if (!firedRef.current) return
    firedRef.current = false
    event.preventDefault()
    event.stopPropagation()
  }, [])

  const onContextMenu = useCallback((event: ReactMouseEvent<T>) => {
    // Touch browsers open a context menu on long press; the press replaces it.
    // A plain right click with no press armed keeps the native menu.
    if (startRef.current || firedRef.current) event.preventDefault()
  }, [])

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: clear,
    onPointerLeave: clear,
    onPointerCancel: clear,
    onClickCapture,
    onContextMenu,
  }
}
