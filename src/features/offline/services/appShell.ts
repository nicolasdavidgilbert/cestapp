/** Whether the app's own pages and code are on the device. The names are those of public/sw.js. */
const PAGES_CACHE = 'cesta-pages-v2'
const LIST_PAGE = '/dashboard/00000000-0000-4000-8000-000000000000'
const PAGES_SAVED_MESSAGE = 'pages-saved'

let saved = false
const listeners = new Set<() => void>()

async function check() {
  if (saved || !('serviceWorker' in navigator) || !('caches' in window)) return
  // The service worker stores a page only after all of its files.
  const page = await caches.match(LIST_PAGE, { cacheName: PAGES_CACHE }).catch(() => undefined)
  if (!page || saved) return
  saved = true
  for (const listener of listeners) listener()
}

const onMessage = (event: MessageEvent) => {
  if (event.data === PAGES_SAVED_MESSAGE) void check()
}

export const isAppSaved = () => saved

export function subscribeToAppSaved(listener: () => void) {
  if (listeners.size === 0) navigator.serviceWorker?.addEventListener('message', onMessage)
  listeners.add(listener)
  void check()
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) navigator.serviceWorker?.removeEventListener('message', onMessage)
  }
}
