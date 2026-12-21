'use client'

import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react'

const MOVE_MS = 180
const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)'
const AUTO_SCROLL_EDGE = 72
const AUTO_SCROLL_MAX_SPEED = 14

/** Layout box relative to the offset parent: unaffected by transforms and scroll. */
type Box = { x: number; y: number; w: number; h: number }

type DragState = {
  id: string
  pointerId: number
  startPageX: number
  startPageY: number
  startBox: Box
}

function boxOf(element: HTMLElement): Box {
  return { x: element.offsetLeft, y: element.offsetTop, w: element.offsetWidth, h: element.offsetHeight }
}

function moveItem(order: string[], id: string, toIndex: number) {
  const next = order.filter((current) => current !== id)
  next.splice(toIndex, 0, id)
  return next
}

type UseSortableOptions = {
  /** Ids in their current order. */
  ids: string[]
  /** Called once, on drop (or keyboard move), with the new order. */
  onReorder: (ids: string[]) => void
  disabled?: boolean
}

/**
 * Drag-and-drop reordering with Pointer Events, for vertical lists and grids.
 * Items are dragged by a handle; the others slide out of the way while the
 * dragged one follows the pointer, and the page scrolls near the edges. The
 * handle also moves its item with the arrow keys.
 */
export function useSortable({ ids, onReorder, disabled = false }: UseSortableOptions) {
  const elementsRef = useRef(new Map<string, HTMLElement>())
  const refCallbacksRef = useRef(new Map<string, (element: HTMLElement | null) => void>())
  const [dragOrder, setDragOrder] = useState<string[] | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const dragOrderRef = useRef<string[] | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const pointerRef = useRef({ pageX: 0, pageY: 0, clientY: 0 })
  const flipFromRef = useRef<Map<string, Box> | null>(null)
  const scrollFrameRef = useRef<number | null>(null)
  const onReorderRef = useRef(onReorder)
  const idsRef = useRef(ids)
  const removeWindowListenersRef = useRef<(() => void) | null>(null)

  useLayoutEffect(() => {
    onReorderRef.current = onReorder
    idsRef.current = ids
  }, [ids, onReorder])

  const order = dragOrder ?? ids

  /** Keeps the dragged item under the pointer; returns its centre. */
  const placeDragged = useCallback(() => {
    const drag = dragRef.current
    const element = drag ? elementsRef.current.get(drag.id) : undefined
    if (!drag || !element) return null
    const box = boxOf(element)
    const x = drag.startBox.x + pointerRef.current.pageX - drag.startPageX
    const y = drag.startBox.y + pointerRef.current.pageY - drag.startPageY
    element.style.transform = `translate(${x - box.x}px, ${y - box.y}px)`
    return { cx: x + box.w / 2, cy: y + box.h / 2, box }
  }, [])

  const setOrder = useCallback((next: string[]) => {
    const boxes = new Map<string, Box>()
    elementsRef.current.forEach((element, id) => boxes.set(id, boxOf(element)))
    flipFromRef.current = boxes
    dragOrderRef.current = next
    setDragOrder(next)
  }, [])

  /** Moves the dragged item once its centre is past another item's centre. */
  const step = useCallback(() => {
    const drag = dragRef.current
    const placed = placeDragged()
    const current = dragOrderRef.current
    if (!drag || !placed || !current) return
    const fromIndex = current.indexOf(drag.id)

    // The closest other item, by centre.
    let target = -1
    let targetBox: Box | null = null
    let closest = Infinity
    current.forEach((id, index) => {
      if (id === drag.id) return
      const element = elementsRef.current.get(id)
      if (!element) return
      const box = boxOf(element)
      const distance = Math.hypot(placed.cx - (box.x + box.w / 2), placed.cy - (box.y + box.h / 2))
      if (distance < closest) {
        closest = distance
        target = index
        targetBox = box
      }
    })
    if (target < 0 || !targetBox) return
    const box: Box = targetBox
    // Move only once the centre has passed the target's centre: in a grid row
    // horizontally, otherwise vertically. This avoids flip-flopping between
    // items of different sizes.
    const sameRow = Math.abs(box.y - placed.box.y) < 1
    const past = target > fromIndex
      ? sameRow ? placed.cx > box.x + box.w / 2 : placed.cy > box.y + box.h / 2
      : sameRow ? placed.cx < box.x + box.w / 2 : placed.cy < box.y + box.h / 2
    if (past) setOrder(moveItem(current, drag.id, target))
  }, [placeDragged, setOrder])

  // After the order changes mid-drag: slide the other items from their old
  // place to the new one, and keep the dragged item under the pointer.
  useLayoutEffect(() => {
    const from = flipFromRef.current
    if (!from) return
    flipFromRef.current = null
    elementsRef.current.forEach((element, id) => {
      if (id === dragRef.current?.id) return
      const before = from.get(id)
      if (!before) return
      const after = boxOf(element)
      const dx = before.x - after.x
      const dy = before.y - after.y
      if (!dx && !dy) return
      element.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: MOVE_MS, easing: EASING })
    })
    placeDragged()
  }, [dragOrder, placeDragged])

  const stopAutoScroll = useCallback(() => {
    if (scrollFrameRef.current !== null) cancelAnimationFrame(scrollFrameRef.current)
    scrollFrameRef.current = null
  }, [])

  /** Scrolls the page while the pointer is near the top or bottom edge. */
  const startAutoScroll = useCallback(() => {
    if (scrollFrameRef.current !== null) return
    const tick = () => {
      const { clientY } = pointerRef.current
      const speed =
        clientY < AUTO_SCROLL_EDGE
          ? -AUTO_SCROLL_MAX_SPEED * (1 - clientY / AUTO_SCROLL_EDGE)
          : clientY > window.innerHeight - AUTO_SCROLL_EDGE
            ? AUTO_SCROLL_MAX_SPEED * (1 - (window.innerHeight - clientY) / AUTO_SCROLL_EDGE)
            : 0
      if (!speed || !dragRef.current) {
        scrollFrameRef.current = null
        return
      }
      const before = window.scrollY
      window.scrollBy(0, speed)
      pointerRef.current.pageY += window.scrollY - before
      step()
      scrollFrameRef.current = requestAnimationFrame(tick)
    }
    scrollFrameRef.current = requestAnimationFrame(tick)
  }, [step])

  const finish = useCallback(
    (commit: boolean) => {
      const drag = dragRef.current
      if (!drag) return
      dragRef.current = null
      removeWindowListenersRef.current?.()
      removeWindowListenersRef.current = null
      stopAutoScroll()
      const element = elementsRef.current.get(drag.id)
      if (element) {
        const transform = element.style.transform
        element.style.transform = ''
        element.style.zIndex = ''
        element.style.position = ''
        if (transform) element.animate([{ transform }, { transform: 'none' }], { duration: MOVE_MS, easing: EASING })
      }
      const finalOrder = dragOrderRef.current
      dragOrderRef.current = null
      setDragOrder(null)
      setDraggingId(null)
      const previousIds = idsRef.current
      if (commit && finalOrder && finalOrder.some((id, index) => id !== previousIds[index])) onReorderRef.current(finalOrder)
    },
    [stopAutoScroll]
  )

  // Latest step/finish for the window listeners of a drag in progress.
  const stepRef = useRef(step)
  const finishRef = useRef(finish)
  const startAutoScrollRef = useRef(startAutoScroll)
  useLayoutEffect(() => {
    stepRef.current = step
    finishRef.current = finish
    startAutoScrollRef.current = startAutoScroll
  }, [finish, startAutoScroll, step])

  useLayoutEffect(
    () => () => {
      removeWindowListenersRef.current?.()
      stopAutoScroll()
    },
    [stopAutoScroll]
  )

  const getItemRef = useCallback((id: string) => {
    let callback = refCallbacksRef.current.get(id)
    if (!callback) {
      callback = (element: HTMLElement | null) => {
        if (element) elementsRef.current.set(id, element)
        else elementsRef.current.delete(id)
      }
      refCallbacksRef.current.set(id, callback)
    }
    return callback
  }, [])

  const getHandleProps = useCallback(
    (id: string) => ({
      onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
        if (disabled || dragRef.current) return
        if (event.pointerType === 'mouse' && event.button !== 0) return
        const element = elementsRef.current.get(id)
        if (!element) return
        // Not a click, a long press or a text selection: only a drag.
        event.preventDefault()
        event.stopPropagation()
        pointerRef.current = { pageX: event.pageX, pageY: event.pageY, clientY: event.clientY }
        dragRef.current = {
          id,
          pointerId: event.pointerId,
          startPageX: event.pageX,
          startPageY: event.pageY,
          startBox: boxOf(element),
        }
        element.style.position = 'relative'
        element.style.zIndex = '20'
        dragOrderRef.current = ids
        setDragOrder(ids)
        setDraggingId(id)
        navigator.vibrate?.(8)

        // On the window, not with pointer capture: reordering moves the
        // dragged node in the DOM, and moving it drops the capture.
        const pointerId = event.pointerId
        const onMove = (moveEvent: PointerEvent) => {
          if (moveEvent.pointerId !== pointerId) return
          pointerRef.current = { pageX: moveEvent.pageX, pageY: moveEvent.pageY, clientY: moveEvent.clientY }
          stepRef.current()
          startAutoScrollRef.current()
        }
        const onEnd = (endEvent: PointerEvent) => {
          if (endEvent.pointerId === pointerId) finishRef.current(true)
        }
        window.addEventListener('pointermove', onMove)
        window.addEventListener('pointerup', onEnd)
        window.addEventListener('pointercancel', onEnd)
        removeWindowListenersRef.current = () => {
          window.removeEventListener('pointermove', onMove)
          window.removeEventListener('pointerup', onEnd)
          window.removeEventListener('pointercancel', onEnd)
        }
      },
      // The handle may sit inside a link or a pressable row.
      onClick: (event: ReactMouseEvent<HTMLElement>) => {
        event.preventDefault()
        event.stopPropagation()
      },
      onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => {
        if (disabled) return
        const delta = event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : 0
        if (!delta) return
        event.preventDefault()
        const index = ids.indexOf(id)
        const target = index + delta
        if (index < 0 || target < 0 || target >= ids.length) return
        onReorderRef.current(moveItem(ids, id, target))
      },
      onContextMenu: (event: ReactMouseEvent<HTMLElement>) => event.preventDefault(),
      style: { touchAction: 'none' } as const,
    }),
    [disabled, ids]
  )

  return { order, draggingId, getItemRef, getHandleProps }
}

export type SortableHandleProps = ReturnType<ReturnType<typeof useSortable>['getHandleProps']>
