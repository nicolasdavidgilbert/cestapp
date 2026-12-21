'use client'

import type { ReactNode, Ref } from 'react'
import { useLongPress } from '@/src/hooks/useLongPress'
import type { DragPointer } from '@/src/hooks/useSortable'
import { cn } from '@/src/utils/classNames'

type LongPressAreaProps = {
  ref?: Ref<HTMLDivElement>
  /** Long press and release without moving. */
  onLongPress?: (element: HTMLDivElement) => void
  /** Long press and then move: start a drag from `origin`, with the pointer now at `current`. */
  onDragStart?: (origin: DragPointer, current: DragPointer) => void
  className?: string
  children: ReactNode
}

/** Wrapper that turns a long press into an action and a long press plus move into a drag. */
export function LongPressArea({ ref, onLongPress, onDragStart, className, children }: LongPressAreaProps) {
  const handlers = useLongPress<HTMLDivElement>(onLongPress, {
    onDragStart: onDragStart && ((_element, origin, current) => onDragStart(origin, current)),
  })
  return (
    <div ref={ref} {...handlers} className={cn('transition-[scale] select-none [-webkit-touch-callout:none]', className)}>
      {children}
    </div>
  )
}
