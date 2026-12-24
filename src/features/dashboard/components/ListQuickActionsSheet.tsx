'use client'

import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import type { DashboardList } from '@/src/features/dashboard/types'

type ListQuickActionsSheetProps = {
  list: DashboardList
  /** An action is in progress: the buttons wait. */
  busy: boolean
  onClose: () => void
  onOpen: () => void
  onShare: () => void
  onDuplicate: () => void
  onRename: (name: string) => void
  onDelete: () => void
  onLeave: () => void
}

function ActionButton({
  icon,
  label,
  onClick,
  disabled,
  danger = false,
}: {
  icon: ReactNode
  label: string
  onClick: () => void
  disabled: boolean
  danger?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left text-sm font-bold transition-colors disabled:cursor-wait disabled:opacity-50 ${
        danger ? 'text-destructive hover:bg-destructive/10' : 'text-foreground hover:bg-foreground/5'
      }`}
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${danger ? 'bg-destructive/10' : 'bg-muted/60'}`}>
        {icon}
      </span>
      {label}
    </button>
  )
}

const iconClass = 'h-4.5 w-4.5'

/** Pulled this far down (or flicked), the sheet closes on release. */
const DISMISS_PX = 96
const FLICK_PX_PER_MS = 0.6
const SETTLE_MS = 220

/**
 * Quick actions for a list on the dashboard, opened with a long press on its
 * card. A sheet at the bottom on phones, a centred panel on wider screens.
 */
export function ListQuickActionsSheet({ list, busy, onClose, onOpen, onShare, onDuplicate, onRename, onDelete, onLeave }: ListQuickActionsSheetProps) {
  const titleId = useId()
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState(list.name)
  const inputRef = useRef<HTMLInputElement>(null)
  const isOwner = list.access === 'owner'
  const [dragY, setDragY] = useState(0)
  const [phase, setPhase] = useState<'idle' | 'dragging' | 'settling' | 'closing'>('idle')
  const dragRef = useRef<{ pointerId: number; startY: number; lastY: number; lastT: number; velocity: number; active: boolean } | null>(null)
  const swallowClickRef = useRef(false)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    },
    []
  )

  // Swipe down to close: the sheet follows the finger and the backdrop fades.
  const onPanelPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (phase === 'closing' || (event.pointerType === 'mouse' && event.button !== 0)) return
    swallowClickRef.current = false
    dragRef.current = { pointerId: event.pointerId, startY: event.clientY, lastY: event.clientY, lastT: event.timeStamp, velocity: 0, active: false }
  }
  const onPanelPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const dy = event.clientY - drag.startY
    if (!drag.active) {
      if (dy < 8) {
        if (dy < -8) dragRef.current = null
        return
      }
      drag.active = true
      swallowClickRef.current = true
      setPhase('dragging')
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {
        // Without capture the sheet still follows while the pointer is over it.
      }
    }
    const elapsed = event.timeStamp - drag.lastT
    if (elapsed > 0) drag.velocity = (event.clientY - drag.lastY) / elapsed
    drag.lastY = event.clientY
    drag.lastT = event.timeStamp
    // Upwards it only gives a little.
    setDragY(dy > 0 ? dy : dy * 0.2)
  }
  const onPanelPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    dragRef.current = null
    if (!drag.active) return
    const dy = event.clientY - drag.startY
    if (event.type !== 'pointercancel' && (dy >= DISMISS_PX || drag.velocity >= FLICK_PX_PER_MS)) {
      setPhase('closing')
      setDragY(window.innerHeight)
      closeTimerRef.current = setTimeout(onClose, SETTLE_MS)
    } else {
      setPhase('settling')
      setDragY(0)
      closeTimerRef.current = setTimeout(() => setPhase('idle'), SETTLE_MS)
    }
  }
  // The release after a swipe is not a tap on a button.
  const onPanelClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!swallowClickRef.current) return
    swallowClickRef.current = false
    event.preventDefault()
    event.stopPropagation()
  }

  const moving = phase !== 'idle'
  const panelStyle = moving
    ? { translate: `0 ${dragY}px`, transition: phase === 'dragging' ? 'none' : `translate ${SETTLE_MS}ms ease-out` }
    : undefined
  const backdropStyle = moving
    ? {
        opacity: phase === 'closing' ? 0 : Math.max(0, 1 - Math.max(0, dragY) / 320),
        transition: phase === 'dragging' ? 'none' : `opacity ${SETTLE_MS}ms ease-out`,
      }
    : undefined

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  useEffect(() => {
    if (renaming) inputRef.current?.select()
  }, [renaming])

  const submitRename = (event: FormEvent) => {
    event.preventDefault()
    const nextName = name.trim()
    if (!nextName || nextName === list.name) {
      setRenaming(false)
      return
    }
    onRename(nextName)
  }

  return (
    <div className="fixed inset-0 z-60 flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-background/70 backdrop-blur-md" style={backdropStyle} onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={panelStyle}
        onPointerDown={onPanelPointerDown}
        onPointerMove={onPanelPointerMove}
        onPointerUp={onPanelPointerEnd}
        onPointerCancel={onPanelPointerEnd}
        onClickCapture={onPanelClickCapture}
        className="relative w-full max-w-sm animate-list-item-in touch-none rounded-t-4xl border border-border bg-muted p-3 pb-[calc(var(--safe-bottom)+2rem)] shadow-2xl select-none sm:rounded-4xl sm:pb-3"
      >
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-foreground/15 sm:hidden" aria-hidden="true" />
        <div className="px-4 pt-2 pb-3">
          <p className="text-[10px] font-bold tracking-[0.2em] text-secondary/70 uppercase">
            {isOwner ? 'Lista propia' : 'Lista compartida'}
          </p>
          <h2 id={titleId} className="truncate text-lg font-bold text-foreground">
            {list.name}
          </h2>
        </div>

        {renaming ? (
          <form onSubmit={submitRename} className="space-y-3 px-2 pb-2">
            <input
              ref={inputRef}
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={120}
              aria-label="Nuevo nombre de la lista"
              className="w-full rounded-2xl border border-border bg-background/60 px-4 py-3 text-sm font-semibold text-foreground outline-none focus:border-secondary"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRenaming(false)}
                disabled={busy}
                className="flex-1 rounded-2xl border border-border px-4 py-3 text-xs font-bold tracking-widest text-muted-foreground uppercase"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy || !name.trim()}
                className="flex-1 rounded-2xl bg-secondary px-4 py-3 text-xs font-bold tracking-widest text-secondary-foreground uppercase disabled:opacity-50"
              >
                {busy ? 'Guardando' : 'Guardar'}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-1">
            <ActionButton
              onClick={onOpen}
              disabled={busy}
              label="Abrir"
              icon={
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className={iconClass}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                </svg>
              }
            />
            {isOwner && (
              <ActionButton
                onClick={() => setRenaming(true)}
                disabled={busy}
                label="Renombrar"
                icon={
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className={iconClass}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" />
                  </svg>
                }
              />
            )}
            {isOwner && (
              <ActionButton
                onClick={onShare}
                disabled={busy}
                label="Compartir"
                icon={
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className={iconClass}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM4 19.235v-.11a6.375 6.375 0 0112.75 0v.109A12.318 12.318 0 0110.374 21c-2.331 0-4.512-.645-6.374-1.766z" />
                  </svg>
                }
              />
            )}
            <ActionButton
              onClick={onDuplicate}
              disabled={busy}
              label="Duplicar"
              icon={
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className={iconClass}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 00-3.375-3.375h-1.5a1.125 1.125 0 01-1.125-1.125v-1.5a3.375 3.375 0 00-3.375-3.375H9.75" />
                </svg>
              }
            />
            {!isOwner && (
              <ActionButton
                onClick={onLeave}
                disabled={busy}
                danger
                label="Salir de la lista"
                icon={
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className={iconClass}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
                  </svg>
                }
              />
            )}
            {isOwner && (
              <ActionButton
                onClick={onDelete}
                disabled={busy}
                danger
                label="Eliminar"
                icon={
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className={iconClass}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                  </svg>
                }
              />
            )}
          </div>
        )}
      </div>
    </div>
  )
}
