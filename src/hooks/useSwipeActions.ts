'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

type SwipeActionsOptions = {
  /** Swiped far enough to the right. */
  onSwipeRight?: () => void
  /** Swiped far enough to the left: the row slides out first. */
  onSwipeLeft?: () => void
  /** Pixels to swipe before the action happens on release. */
  threshold?: number
}

const SETTLE_MS = 200
const OUT_MS = 180

/**
 * State for a row that follows a horizontal swipe and runs an action when
 * released past the threshold. Pass `swipe` to `useLongPress({ onSwipe })`.
 */
export function useSwipeActions({ onSwipeRight, onSwipeLeft, threshold = 96 }: SwipeActionsOptions) {
  const [offset, setOffset] = useState(0)
  const [settling, setSettling] = useState(false)
  const passedRef = useRef(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const actionsRef = useRef({ onSwipeRight, onSwipeLeft })

  useEffect(() => {
    actionsRef.current = { onSwipeRight, onSwipeLeft }
  }, [onSwipeLeft, onSwipeRight])

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    },
    []
  )

  const onMove = useCallback(
    (dx: number) => {
      const { onSwipeRight: right, onSwipeLeft: left } = actionsRef.current
      // A side with no action only gives a little, then stops.
      const next = (dx > 0 && !right) || (dx < 0 && !left) ? dx * 0.15 : dx
      setSettling(false)
      setOffset(next)
      const passed = Math.abs(next) >= threshold
      if (passed !== passedRef.current) {
        passedRef.current = passed
        if (passed) navigator.vibrate?.(8)
      }
    },
    [threshold]
  )

  const onEnd = useCallback(
    (dx: number) => {
      const { onSwipeRight: right, onSwipeLeft: left } = actionsRef.current
      passedRef.current = false
      setSettling(true)
      if (timerRef.current) clearTimeout(timerRef.current)
      const settleBack = () => {
        setOffset(0)
        timerRef.current = setTimeout(() => {
          timerRef.current = null
          setSettling(false)
        }, SETTLE_MS)
      }
      if (right && dx >= threshold) {
        settleBack()
        right()
      } else if (left && dx <= -threshold) {
        setOffset(-window.innerWidth)
        timerRef.current = setTimeout(() => {
          timerRef.current = null
          left()
          // The row is gone by now, unless the action could not be done: then it comes back.
          setOffset(0)
          setSettling(false)
        }, OUT_MS)
      } else {
        settleBack()
      }
    },
    [threshold]
  )

  const swipe = useMemo(() => ({ onMove, onEnd }), [onEnd, onMove])

  // Follows the finger with no transition; eases back or out on release.
  const style: CSSProperties | undefined =
    offset === 0 && !settling
      ? undefined
      : {
          translate: `${offset}px 0`,
          transition: settling ? `translate ${offset < -threshold ? OUT_MS : SETTLE_MS}ms ease-out` : 'none',
        }

  return { swipe, offset, style, passed: Math.abs(offset) >= threshold }
}
