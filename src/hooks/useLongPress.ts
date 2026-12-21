'use client'

import { useCallback, useEffect, useRef } from 'react'
import type { DragEvent as ReactDragEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react'
import type { DragPointer } from '@/src/hooks/useSortable'

type LongPressOptions<T extends HTMLElement> = {
  /** Milliseconds the pointer must stay still before the press is armed (vibration, lift, drag ready). */
  delay?: number
  /** Further milliseconds, still and pressed, before `onLongPress` is called. */
  openDelay?: number
  /** Pixels the pointer may drift before the press is cancelled (a scroll) or, once armed, becomes a drag. */
  moveTolerance?: number
  /**
   * Called when an armed press starts moving: hand the pointer to a drag.
   * `origin` is where the press began, `current` where the pointer is now.
   */
  onDragStart?: (element: T, origin: DragPointer, current: DragPointer) => void
  /**
   * Horizontal swipe before the press is armed: `onMove` gets the horizontal
   * offset while the pointer moves, `onEnd` the final one (0 if cancelled).
   */
  onSwipe?: { onMove: (dx: number) => void; onEnd: (dx: number) => void }
}

type Press<T> = {
  element: T
  pointerId: number
  x: number
  y: number
  pageX: number
  pageY: number
  armed: boolean
  swiping: boolean
}

/**
 * Long press with Pointer Events (touch, mouse and pen). Moving sideways
 * before the press is armed is a swipe, if `onSwipe` is given. Holding still for
 * `delay` arms the press: a short vibration and a slight lift, and from then
 * on moving calls `onDragStart`. Holding still for `openDelay` more calls
 * `onLongPress`, without waiting for the release. Moving before the press is
 * armed cancels it, so scrolling still works. The click after an armed press
 * is swallowed, and no text is selected.
 */
export function useLongPress<T extends HTMLElement>(
  onLongPress: ((element: T) => void) | undefined,
  { delay = 600, openDelay = 250, moveTolerance = 10, onDragStart, onSwipe }: LongPressOptions<T> = {}
) {
  const pressRef = useRef<Press<T> | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const swallowClickRef = useRef(false)
  const removeListenersRef = useRef<(() => void) | null>(null)
  const callbacksRef = useRef({ onLongPress, onDragStart, onSwipe })

  useEffect(() => {
    callbacksRef.current = { onLongPress, onDragStart, onSwipe }
  }, [onDragStart, onLongPress, onSwipe])

  /** Ends the press: stops the timer, drops the lift and the listeners. */
  const end = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = null
    const press = pressRef.current
    if (press) press.element.style.scale = ''
    pressRef.current = null
    removeListenersRef.current?.()
    removeListenersRef.current = null
  }, [])

  useEffect(() => end, [end])

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<T>) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      end()
      swallowClickRef.current = false
      const press: Press<T> = {
        element: event.currentTarget,
        pointerId: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        pageX: event.pageX,
        pageY: event.pageY,
        armed: false,
        swiping: false,
      }
      pressRef.current = press

      timerRef.current = setTimeout(() => {
        timerRef.current = null
        press.armed = true
        swallowClickRef.current = true
        window.getSelection()?.removeAllRanges()
        navigator.vibrate?.(12)
        press.element.style.scale = '1.02'
        if (!callbacksRef.current.onLongPress) return
        timerRef.current = setTimeout(() => {
          timerRef.current = null
          // Drop the lift first: the detail starts from the row at rest.
          press.element.style.scale = ''
          callbacksRef.current.onLongPress?.(press.element)
        }, openDelay)
      }, delay)

      // On the window and the document: the release may land elsewhere (on
      // the modal), and the element may move in the DOM once a drag starts.
      const onMove = (moveEvent: PointerEvent) => {
        if (moveEvent.pointerId !== press.pointerId) return
        const dx = moveEvent.clientX - press.x
        const dy = moveEvent.clientY - press.y
        if (press.swiping) {
          callbacksRef.current.onSwipe?.onMove(dx)
          return
        }
        if (Math.hypot(dx, dy) <= moveTolerance) return
        if (!press.armed) {
          // Mostly sideways: a swipe. Otherwise a scroll, which cancels.
          if (callbacksRef.current.onSwipe && Math.abs(dx) > Math.abs(dy)) {
            if (timerRef.current) clearTimeout(timerRef.current)
            timerRef.current = null
            press.swiping = true
            swallowClickRef.current = true
            window.getSelection()?.removeAllRanges()
            callbacksRef.current.onSwipe.onMove(dx)
            return
          }
          end()
          return
        }
        const startDrag = callbacksRef.current.onDragStart
        end()
        startDrag?.(
          press.element,
          { pointerId: press.pointerId, pageX: press.pageX, pageY: press.pageY, clientY: press.y },
          { pointerId: press.pointerId, pageX: moveEvent.pageX, pageY: moveEvent.pageY, clientY: moveEvent.clientY }
        )
      }
      const onEnd = (endEvent: PointerEvent) => {
        if (endEvent.pointerId !== press.pointerId) return
        end()
        if (press.swiping) {
          const dx = endEvent.type === 'pointercancel' ? 0 : endEvent.clientX - press.x
          callbacksRef.current.onSwipe?.onEnd(dx)
        }
      }
      // While pressing nothing gets selected, and an armed press or a swipe
      // does not scroll the page when the finger moves.
      const preventSelection = (selectEvent: Event) => selectEvent.preventDefault()
      const preventArmedScroll = (touchEvent: TouchEvent) => {
        if (press.armed || press.swiping) touchEvent.preventDefault()
      }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onEnd)
      window.addEventListener('pointercancel', onEnd)
      document.addEventListener('selectstart', preventSelection, true)
      document.addEventListener('touchmove', preventArmedScroll, { passive: false })
      removeListenersRef.current = () => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onEnd)
        window.removeEventListener('pointercancel', onEnd)
        document.removeEventListener('selectstart', preventSelection, true)
        document.removeEventListener('touchmove', preventArmedScroll)
      }
    },
    [delay, end, moveTolerance, openDelay]
  )

  const onClickCapture = useCallback((event: ReactMouseEvent<T>) => {
    if (!swallowClickRef.current) return
    swallowClickRef.current = false
    event.preventDefault()
    event.stopPropagation()
  }, [])

  const onContextMenu = useCallback((event: ReactMouseEvent<T>) => {
    // Touch browsers open a context menu on long press; the press replaces it.
    // A plain right click with no press in progress keeps the native menu.
    if (pressRef.current || swallowClickRef.current) event.preventDefault()
  }, [])

  // Links and images would otherwise start the browser's own drag.
  const onDragStartNative = useCallback((event: ReactDragEvent<T>) => event.preventDefault(), [])

  return { onPointerDown, onClickCapture, onContextMenu, onDragStart: onDragStartNative }
}
