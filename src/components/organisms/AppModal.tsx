'use client'

import type { AppModalProps, ModalHeaderProps } from '@/src/types/ui'
import { cn } from '@/src/utils/classNames'

export function AppModal({ open, onClose, children, overlayClassName, panelClassName }: AppModalProps) {
  if (!open) return null

  return (
    <div
      className={cn(
        // Transparent borders keep the panel off the system bars while the blur still covers them.
        'border-t-(length:--safe-top) border-b-(length:--safe-bottom) border-transparent',
        'fixed inset-0 z-60 flex items-center justify-center bg-background/80 backdrop-blur-md p-0 sm:p-6',
        overlayClassName
      )}
      onClick={onClose}
    >
      <div
        className={cn(
          'border border-border bg-muted shadow-2xl',
          panelClassName
        )}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  )
}

export function ModalHeader({
  title,
  subtitle,
  onClose,
  closeDisabled,
  className,
  titleClassName,
  closeButtonClassName,
}: ModalHeaderProps) {
  return (
    <div className={cn('flex items-center justify-between border-b border-border bg-foreground/2 p-5 sm:p-8', className)}>
      <div className="space-y-0.5 sm:space-y-1">
        <h2 className={cn('text-xl sm:text-2xl font-bold tracking-tight text-foreground leading-tight', titleClassName)}>{title}</h2>
        {subtitle && <p className="text-[10px] sm:text-xs font-medium uppercase tracking-widest text-muted-foreground">{subtitle}</p>}
      </div>
      <button
        type="button"
        onClick={onClose}
        disabled={closeDisabled}
        className={cn(
          'flex h-10 w-10 items-center justify-center rounded-xl bg-muted/40 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50',
          closeButtonClassName
        )}
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="h-5 w-5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  )
}
