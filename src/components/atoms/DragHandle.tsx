'use client'

import type { SortableHandleProps } from '@/src/hooks/useSortable'
import { cn } from '@/src/utils/classNames'

type DragHandleProps = {
  handleProps: SortableHandleProps
  label: string
  dragging?: boolean
  className?: string
}

/** Grip to drag an item to a new place; the arrow keys also move it. */
export function DragHandle({ handleProps, label, dragging = false, className }: DragHandleProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title="Arrastra para reordenar"
      {...handleProps}
      className={cn(
        'flex h-9 w-6 shrink-0 cursor-grab items-center justify-center rounded-lg text-muted-foreground/50 transition-colors select-none hover:bg-muted/40 hover:text-foreground focus-visible:text-foreground',
        dragging && 'cursor-grabbing text-foreground',
        className
      )}
    >
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
        <circle cx="9" cy="6" r="1.6" />
        <circle cx="15" cy="6" r="1.6" />
        <circle cx="9" cy="12" r="1.6" />
        <circle cx="15" cy="12" r="1.6" />
        <circle cx="9" cy="18" r="1.6" />
        <circle cx="15" cy="18" r="1.6" />
      </svg>
    </button>
  )
}
