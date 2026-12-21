'use client'

import { useEffect, useRef, useState } from 'react'

const TRIGGER_PX = 72
const MAX_PX = 110
const RESISTANCE = 0.5

/**
 * Pull down from the top of the page to refresh, on touch screens. Ignored
 * while the page is scrolled, while a modal locks the page, and when another
 * gesture (a swipe, a drag) has already claimed the touch.
 */
export function usePullToRefresh(onRefresh: () => Promise<unknown>, { disabled = false }: { disabled?: boolean } = {}) {
  const [pull, setPull] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const onRefreshRef = useRef(onRefresh)
  const refreshingRef = useRef(false)

  useEffect(() => {
    onRefreshRef.current = onRefresh
  }, [onRefresh])

  useEffect(() => {
    if (disabled) return
    let startX = 0
    let startY = 0
    let tracking = false
    let pulling = false
    let distance = 0

    const reset = () => {
      tracking = false
      pulling = false
      distance = 0
      setPull(0)
    }

    const onTouchStart = (event: TouchEvent) => {
      if (refreshingRef.current || event.touches.length !== 1) return
      if (window.scrollY > 0 || document.body.style.overflow === 'hidden') return
      startX = event.touches[0].clientX
      startY = event.touches[0].clientY
      tracking = true
      pulling = false
    }

    const onTouchMove = (event: TouchEvent) => {
      if (!tracking) return
      // Another gesture took this touch (it cancelled the scroll).
      if (event.defaultPrevented && !pulling) {
        reset()
        return
      }
      const dx = event.touches[0].clientX - startX
      const dy = event.touches[0].clientY - startY
      if (!pulling) {
        if (Math.abs(dy) < 8) return
        if (dy < 0 || Math.abs(dx) > dy || window.scrollY > 0) {
          tracking = false
          return
        }
        pulling = true
      }
      // Own the gesture: no native overscroll or scroll while pulling.
      if (event.cancelable) event.preventDefault()
      distance = Math.min(MAX_PX, Math.max(0, dy * RESISTANCE))
      setPull(distance)
    }

    const onTouchEnd = () => {
      if (!tracking) return
      const shouldRefresh = pulling && distance >= TRIGGER_PX
      reset()
      if (!shouldRefresh) return
      refreshingRef.current = true
      setRefreshing(true)
      navigator.vibrate?.(10)
      void Promise.resolve(onRefreshRef.current()).finally(() => {
        refreshingRef.current = false
        setRefreshing(false)
      })
    }

    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd)
    window.addEventListener('touchcancel', reset)
    return () => {
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', reset)
    }
  }, [disabled])

  return { pull, refreshing, ready: pull >= TRIGGER_PX }
}
