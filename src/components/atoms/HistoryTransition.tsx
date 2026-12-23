'use client'

import { useLayoutEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'

const LISTS_PATH = '/dashboard'
const isListPath = (path: string) => /^\/dashboard\/[0-9a-f-]{36}$/i.test(path)

/**
 * Makes the phone's back button animate like the links between the lists and a
 * list. The router paints a `popstate` at once, outside any transition, so here
 * it is replaced by the same navigation as the links, over the history entry
 * the browser has just moved to.
 *
 * It must hear the event before the router, hence the layout effect and its
 * place in the root layout. Otherwise going back works, but is not animated.
 */
export function HistoryTransition() {
  const router = useRouter()
  const pathname = usePathname()

  useLayoutEffect(() => {
    // Kept in a listener that is never replaced: a later one would be behind the router's.
    current = { router, pathname }
    // The browser restores the scroll on `popstate`, before the page is there.
    // Done here, the list's name slides to where its card is seen.
    if (restoring === pathname) window.scrollTo({ top: scrollByPath.get(pathname) ?? 0, behavior: 'instant' })
    restoring = null
  }, [router, pathname])

  useLayoutEffect(() => {
    window.addEventListener('popstate', handlePopState)
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      window.removeEventListener('popstate', handlePopState)
      window.removeEventListener('scroll', handleScroll)
    }
  }, [])

  return null
}

let current: { router: ReturnType<typeof useRouter>; pathname: string } | null = null
let restoring: string | null = null
const scrollByPath = new Map<string, number>()

function handleScroll() {
  if (current && current.pathname === window.location.pathname) scrollByPath.set(current.pathname, window.scrollY)
}

function handlePopState(event: PopStateEvent) {
  // Entries that are not the router's, or that the browser has already animated.
  if (!current || !event.state?.__NA || event.hasUAVisualTransition) return

  const { pathname, search, hash } = window.location
  const closes = isListPath(current.pathname) && pathname === LISTS_PATH
  const opens = current.pathname === LISTS_PATH && isListPath(pathname)
  if (!closes && !opens) {
    restoring = null
    return
  }

  event.stopImmediatePropagation()
  restoring = pathname
  current.router.replace(`${pathname}${search}${hash}`, {
    scroll: false,
    transitionTypes: [closes ? 'list-close' : 'list-open'],
  })
}
