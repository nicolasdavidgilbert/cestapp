import { ViewTransition, type ReactNode } from 'react'

/**
 * The lists page and the page of one list. Going from one to the other, the
 * list's name slides to its new place (see `list-name` in both) while the rest
 * leaves and arrives softly. The links say which way with `transitionTypes`, and
 * `HistoryTransition` does it for the phone's back button.
 */
export function ListPageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      enter={{ 'list-open': 'list-page-in', 'list-close': 'list-page-back', default: 'none' }}
      exit={{ 'list-open': 'list-page-out', 'list-close': 'list-page-out', default: 'none' }}
      default="none"
    >
      {children}
    </ViewTransition>
  )
}
