'use client'

import { useCallback, useEffect, useId, useLayoutEffect, useRef, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/src/utils/classNames'

const OPEN_MS = 420
const CLOSE_MS = 300
const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)'

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Transform that makes the panel cover the origin element's box. */
function transformFromOrigin(origin: HTMLElement, panel: HTMLElement) {
  const from = origin.getBoundingClientRect()
  const to = panel.getBoundingClientRect()
  if (!from.width || !from.height || !to.width || !to.height) return null
  const dx = from.left - to.left
  const dy = from.top - to.top
  return `translate(${dx}px, ${dy}px) scale(${from.width / to.width}, ${from.height / to.height})`
}

/** Fixed, non-interactive copy of an element at the given box, for animations. */
function cloneAt(element: HTMLElement, rect: DOMRect, container: HTMLElement) {
  const clone = element.cloneNode(true) as HTMLElement
  clone.removeAttribute('id')
  clone.setAttribute('aria-hidden', 'true')
  clone.inert = true
  Object.assign(clone.style, {
    position: 'fixed',
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    margin: '0',
    transform: 'none',
    transformOrigin: '0 0',
    pointerEvents: 'none',
  })
  container.append(clone)
  return clone
}

/**
 * Puts a copy of the row exactly where the row is, above the backdrop and the
 * panel. Its name and price are left out: those travel on their own.
 */
function mountRowGhost(origin: HTMLElement, container: HTMLElement) {
  const rect = origin.getBoundingClientRect()
  const ghost = cloneAt(origin, rect, container)
  ghost.style.height = `${rect.height}px`
  ghost.querySelectorAll<HTMLElement>('[data-detail-morph]').forEach((element) => {
    element.style.visibility = 'hidden'
  })
  return ghost
}

/** Texts shown both in the row and in the modal, marked with data-detail-morph. */
type MorphPair = { rowText: HTMLElement; modalText: HTMLElement; rowRect: DOMRect; modalRect: DOMRect; scale: number }

function collectMorphPairs(origin: HTMLElement, panel: HTMLElement): MorphPair[] {
  return Array.from(origin.querySelectorAll<HTMLElement>('[data-detail-morph]')).flatMap((rowText) => {
    const modalText = panel.querySelector<HTMLElement>(`[data-detail-morph="${rowText.dataset.detailMorph}"]`)
    if (!modalText) return []
    const rowSize = parseFloat(getComputedStyle(rowText).fontSize)
    const modalSize = parseFloat(getComputedStyle(modalText).fontSize)
    if (!rowSize || !modalSize) return []
    return [{ rowText, modalText, rowRect: rowText.getBoundingClientRect(), modalRect: modalText.getBoundingClientRect(), scale: modalSize / rowSize }]
  })
}

/** Transform that moves an element sitting at `from` onto `to`, scaled. */
function moveTo(from: DOMRect, to: DOMRect, scale: number) {
  return `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${scale})`
}

/**
 * Slides each shared text between its place in the row and in the modal: a
 * copy of the row text and a copy of the modal text travel together and
 * cross-fade, so the name and price move instead of blinking.
 */
function morphTexts(pairs: MorphPair[], container: HTMLElement, direction: 'open' | 'close', duration: number) {
  return pairs.flatMap(({ rowText, modalText, rowRect, modalRect, scale }) => {
    const options = { duration, easing: EASING, fill: 'forwards' as const }
    const rowCopy = cloneAt(rowText, rowRect, container)
    const modalCopy = cloneAt(modalText, modalRect, container)
    const atModal = moveTo(rowRect, modalRect, scale)
    const atRow = moveTo(modalRect, rowRect, 1 / scale)
    // The real modal text stays hidden while its copy travels.
    const hideModalText = modalText.animate([{ opacity: 0 }, { opacity: 0 }], { duration, fill: direction === 'close' ? 'forwards' : 'none' })
    if (direction === 'open') {
      rowCopy.animate([{ transform: 'none', opacity: 1 }, { opacity: 0, offset: 0.45 }, { transform: atModal, opacity: 0 }], options)
      modalCopy.animate([{ transform: atRow, opacity: 0 }, { opacity: 1, offset: 0.45 }, { transform: 'none', opacity: 1 }], options)
    } else {
      modalCopy.animate([{ transform: 'none', opacity: 1 }, { opacity: 0, offset: 0.55 }, { transform: atRow, opacity: 0 }], options)
      rowCopy.animate([{ transform: atModal, opacity: 0 }, { opacity: 1, offset: 0.55 }, { transform: 'none', opacity: 1 }], options)
    }
    return [rowCopy, modalCopy, hideModalText]
  })
}

type DetailModalProps = {
  /** The row it grows out of. Its texts with data-detail-morph travel to those with the same name here. */
  origin: HTMLElement
  title: string
  eyebrow: string
  eyebrowClassName?: string
  onClose: () => void
  /** Set to true to close it from outside, with its animation. */
  dismissed?: boolean
  children: ReactNode
}

/**
 * Detail of a row. It grows out of the row that was long-pressed and shrinks
 * back into it on close, over a blurred backdrop.
 */
export function DetailModal({ origin, title, eyebrow, eyebrowClassName, onClose, dismissed = false, children }: DetailModalProps) {
  const titleId = useId()
  const backdropRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const ghostLayerRef = useRef<HTMLDivElement>(null)
  const closingRef = useRef(false)
  const stopFollowingRef = useRef<(() => void) | null>(null)

  // It opens under a finger still pressed: letting go must not tap what is there now.
  const pressedHereRef = useRef(false)
  const ignoreOpeningTap = (event: ReactMouseEvent) => {
    // A click from the keyboard has no detail.
    if (pressedHereRef.current || event.detail === 0) return
    event.preventDefault()
    event.stopPropagation()
  }

  // Opening: the panel starts on top of the row and grows to its place.
  useLayoutEffect(() => {
    const panel = panelRef.current
    const backdrop = backdropRef.current
    const content = contentRef.current
    const ghostLayer = ghostLayerRef.current
    if (!panel || !backdrop || !content || !ghostLayer) return

    // Hide the row while the panel stands in for it (an animation, so the
    // row's own styles are left untouched and come back on cancel).
    const hideOrigin = origin.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'forwards' })
    const reduced = prefersReducedMotion()
    // Measure before anything moves: the panel is at its final place here.
    const pairs = reduced ? [] : collectMorphPairs(origin, panel)
    const from = reduced ? null : transformFromOrigin(origin, panel)

    backdrop.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduced ? 150 : 300, easing: 'ease-out' })
    if (from) {
      // The row copy fades out while the panel grows from under it and the
      // details fade in, so the row's data never leaves the screen.
      ghostLayer.replaceChildren()
      const ghost = mountRowGhost(origin, ghostLayer)
      ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, delay: 170, easing: 'ease-in', fill: 'forwards' })
      const travellers = morphTexts(pairs, ghostLayer, 'open', OPEN_MS)
      panel.animate([{ transform: from }, { transform: 'none' }], { duration: OPEN_MS, easing: EASING }).onfinish = () => {
        ghostLayer.replaceChildren()
        travellers.forEach((traveller) => {
          if (traveller instanceof Animation) traveller.cancel()
        })
      }
      content.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: 160, easing: 'ease-out', fill: 'backwards' })
    } else {
      panel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' })
    }
    closeButtonRef.current?.focus({ preventScroll: true })

    return () => {
      hideOrigin.cancel()
      // Stop this run's animations so a re-run (React re-runs effects in
      // development) measures the panel at rest, not halfway through.
      ;[panel, backdrop, content, ...panel.querySelectorAll<HTMLElement>('[data-detail-morph]')].forEach((element) =>
        element.getAnimations().forEach((animation) => animation.cancel())
      )
      ghostLayer.replaceChildren()
    }
  }, [origin])

  // Closing: shrink back into the row (if it is still on screen), then unmount.
  const requestClose = useCallback(() => {
    const panel = panelRef.current
    const backdrop = backdropRef.current
    const content = contentRef.current
    const ghostLayer = ghostLayerRef.current
    if (closingRef.current) return
    if (!panel || !backdrop || !content || !ghostLayer) {
      onClose()
      return
    }
    closingRef.current = true

    const reduced = prefersReducedMotion()
    const to = !reduced && origin.isConnected ? transformFromOrigin(origin, panel) : null
    const pairs = to ? collectMorphPairs(origin, panel) : []
    const options = { duration: reduced ? 150 : CLOSE_MS, easing: EASING, fill: 'forwards' as const }

    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], options)
    content.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards' })
    if (to) {
      // Cross-fade into a copy of the row at its place: it is fully visible
      // before the panel lands, and the real row takes over when it unmounts.
      ghostLayer.replaceChildren()
      const ghost = mountRowGhost(origin, ghostLayer)
      ghost.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 100, easing: 'ease-out', fill: 'forwards' })
      morphTexts(pairs, ghostLayer, 'close', CLOSE_MS)
    }
    const animation = to
      ? panel.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.5 }, { transform: to, opacity: 0 }], options)
      : panel.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.96)' }], options)

    // The row may be moving (a drag started from the press): shift the
    // panel and the row copy with it, so they land where the row is now.
    // `translate` adds to the animated `transform` instead of replacing it.
    if (to) {
      const start = origin.getBoundingClientRect()
      let frame = requestAnimationFrame(function follow() {
        const now = origin.getBoundingClientRect()
        const offset = `${now.left - start.left}px ${now.top - start.top}px`
        panel.style.translate = offset
        ghostLayer.style.translate = offset
        frame = requestAnimationFrame(follow)
      })
      stopFollowingRef.current = () => cancelAnimationFrame(frame)
    }
    const finish = () => {
      stopFollowingRef.current?.()
      stopFollowingRef.current = null
      onClose()
    }
    animation.onfinish = finish
    animation.oncancel = finish
  }, [onClose, origin])

  useEffect(() => () => stopFollowingRef.current?.(), [])

  // Asked to close from outside (the press turned into a drag).
  useEffect(() => {
    if (dismissed) requestClose()
  }, [dismissed, requestClose])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') requestClose()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [requestClose])

  return createPortal(
    // Anchored at the top, not centred: when the description arrives the panel
    // only grows downwards, so the title never moves after it lands.
    <div
      onPointerDownCapture={() => {
        pressedHereRef.current = true
      }}
      onClickCapture={ignoreOpeningTap}
      className="fixed inset-0 z-60 flex items-start justify-center p-4 pt-[15vh]"
    >
      <div
        ref={backdropRef}
        className="absolute inset-0 bg-background/60 backdrop-blur-md"
        onClick={requestClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-md origin-top-left overflow-hidden rounded-3xl border border-border bg-muted shadow-2xl will-change-transform"
      >
        <div ref={contentRef} className="max-h-[calc(80vh-var(--safe-bottom))] space-y-6 overflow-y-auto p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 space-y-2">
              <span className={cn('text-[10px] font-bold uppercase tracking-[0.3em]', eyebrowClassName)}>{eyebrow}</span>
              <h2 id={titleId} data-detail-morph="title" className="text-xl font-bold leading-tight tracking-tight wrap-break-word text-foreground">
                {title}
              </h2>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={requestClose}
              aria-label="Cerrar"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted/40 text-muted-foreground transition-colors hover:text-foreground"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="h-5 w-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {children}
        </div>
      </div>
      <div ref={ghostLayerRef} className="pointer-events-none absolute inset-0" aria-hidden="true" />
    </div>,
    document.body
  )
}
