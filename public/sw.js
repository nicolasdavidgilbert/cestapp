/*
 * Lets the app open without a connection. It saves the app's own pages and
 * their files, never personal data: lists live in localStorage, and requests
 * to the backend do not go through here.
 */
// Also in src/features/offline/services/appShell.ts.
const PAGES_CACHE = 'cesta-pages-v2'
const FILES_CACHE = 'cesta-files-v2'
const LIST_PLACEHOLDER = '00000000-0000-4000-8000-000000000000'
const LIST_PAGE = `/dashboard/${LIST_PLACEHOLDER}`
const PAGES = ['/', '/dashboard', '/dashboard/profile', '/products', '/sign-in', LIST_PAGE]
const LIST_PATH = /^\/dashboard\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/i
// Slow signal: better the saved page than a blank screen.
const PAGE_TIMEOUT_MS = 2500

const OFFLINE_HTML = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sin conexión</title>
<body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:16px;text-align:center;font-family:system-ui;background:#141612;color:#f1f3ee">
<h1 style="font-size:20px;margin:0">Sin conexión</h1><p style="margin:0;color:#a1a59a">Esta página necesita internet.</p>
<a href="/dashboard" style="color:#fbbf24;font-weight:700">Ir a mis listas</a></body></html>`

// Vercel serves them from /_next/static/immutable/, `next start` from /_next/static/.
function filesIn(text) {
  const paths = new Set()
  for (const [match] of text.matchAll(/(?:\/_next\/)?static\/[\w.~%@/-]+\.(?:js|css|woff2)/g)) {
    paths.add(match.startsWith('/_next/') ? match : `/_next/${match}`)
  }
  return paths
}

const payloadKey = (path) => `${path}?payload`
const isPayload = (response) => (response.headers.get('Content-Type') || '').startsWith('text/x-component')

async function saveFile(cache, path) {
  const saved = await cache.match(path)
  if (saved) return saved
  const response = await fetch(path)
  if (!response.ok) throw new Error(`${response.status} ${path}`)
  await cache.put(path, response.clone())
  return response
}

/**
 * Downloads the current pages. A page is replaced only once all its files are
 * saved, so what is on the device always works, also in the middle of a deploy.
 */
async function savePages() {
  const files = await caches.open(FILES_CACHE)
  const pages = await caches.open(PAGES_CACHE)
  const used = new Set()

  // What Next.js asks for when moving inside the app: with it saved, a page opens
  // without reloading. Optional: if it is missing the page is opened from its HTML.
  const payloads = await Promise.all(
    PAGES.map(async (path) => {
      const response = await fetch(`${path}?_rsc`, { cache: 'no-store', credentials: 'omit', headers: { RSC: '1' } }).catch(() => null)
      if (!response?.ok || response.redirected || !isPayload(response)) return null
      const text = await response.text()
      for (const file of filesIn(text)) used.add(file)
      return [path, text]
    })
  )

  const responses = await Promise.all(
    PAGES.map(async (path) => {
      const response = await fetch(path, { cache: 'no-store', credentials: 'omit' })
      if (!response.ok || response.redirected) throw new Error(`${response.status} ${path}`)
      const html = await response.text()
      const pageFiles = [...filesIn(html)]
      // Without its code a page would open and stay loading for ever.
      if (!pageFiles.some((file) => file.endsWith('.js'))) throw new Error(`No files found in ${path}`)
      for (const file of pageFiles) used.add(file)
      return [path, html, response.headers]
    })
  )

  for (const path of [...used]) {
    const response = await saveFile(files, path)
    if (!path.endsWith('.css')) continue
    // Fonts are named inside the CSS, relative to it.
    for (const [, url] of (await response.clone().text()).matchAll(/url\(["']?([^"')]+\.woff2)["']?\)/g)) {
      const font = new URL(url, new URL(path, self.location.origin)).pathname
      used.add(font)
      await saveFile(files, font)
    }
  }

  await Promise.all(
    responses.map(([path, html, headers]) => {
      const saved = new Headers({ 'Content-Type': 'text/html; charset=utf-8' })
      const policy = headers.get('Content-Security-Policy')
      if (policy) saved.set('Content-Security-Policy', policy)
      return pages.put(path, new Response(html, { headers: saved }))
    })
  )

  await Promise.all(
    PAGES.map((path, index) => {
      const payload = payloads[index]
      if (!payload) return pages.delete(payloadKey(path))
      return pages.put(payloadKey(path), new Response(payload[1], { headers: { 'Content-Type': 'text/x-component' } }))
    })
  )

  // Files of older versions. The page on screen may still want one: the
  // network has it, and so has the browser's own cache.
  for (const request of await files.keys()) {
    if (!used.has(new URL(request.url).pathname)) await files.delete(request)
  }

  for (const client of await self.clients.matchAll({ includeUncontrolled: true })) client.postMessage('pages-saved')
}

let saving = null
function savePagesOnce() {
  saving ??= savePages().finally(() => {
    saving = null
  })
  return saving
}

/** A saved page, or with `keyOf` what goes with it. */
async function savedPage(url, keyOf = (path) => path) {
  const pages = await caches.open(PAGES_CACHE)
  const list = url.pathname.match(LIST_PATH)
  if (list) {
    // One page serves every list: only the id changes, and it has the same length.
    const response = await pages.match(keyOf(LIST_PAGE))
    if (!response) return null
    const text = (await response.text()).replaceAll(LIST_PLACEHOLDER, list[1])
    return new Response(text, { headers: response.headers })
  }
  return pages.match(keyOf(url.pathname.replace(/(.)\/$/, '$1')))
}

async function openPage(request, url) {
  const saved = await savedPage(url)
  // What is saved opens at once, whatever the signal: it has no personal data and
  // each opening downloads the current version for the next one.
  if (saved && url.pathname !== '/sign-in') return saved
  const controller = new AbortController()
  const timer = saved && setTimeout(() => controller.abort(), PAGE_TIMEOUT_MS)
  try {
    return await fetch(request, { signal: controller.signal })
  } catch {
    return saved || new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
  } finally {
    clearTimeout(timer)
  }
}

// Told by the app, which knows if the backend answers. If this worker restarts
// it is forgotten, and then the time limit below decides.
let offline = false

/** Moving inside the app. On failure Next.js opens the page itself, and `openPage` answers. */
async function openInApp(request, url) {
  // Next.js checks its version and, if it is not that of the page on screen, reloads.
  const isPrefetch = request.headers.has('Next-Router-Prefetch') || request.headers.has('Next-Router-Segment-Prefetch')
  const saved = !isPrefetch && url.pathname !== '/sign-in' && (await savedPage(url, payloadKey))
  if (saved) return saved
  if (offline) return Response.error()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), PAGE_TIMEOUT_MS)
  try {
    return await fetch(request, { signal: controller.signal })
  } catch {
    return Response.error()
  } finally {
    clearTimeout(timer)
  }
}

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(savePagesOnce())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith('cesta-') && name !== PAGES_CACHE && name !== FILES_CACHE) await caches.delete(name)
      }
      await self.clients.claim()
    })()
  )
})

self.addEventListener('message', (event) => {
  if (event.data === 'save-pages') event.waitUntil(savePagesOnce().catch(() => undefined))
  if (event.data === 'offline' || event.data === 'online') offline = event.data === 'offline'
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return

  if (request.mode === 'navigate') {
    event.respondWith(openPage(request, url))
  } else if (url.pathname.startsWith('/_next/static/')) {
    // Their names change with their content, so a saved one is always right.
    event.respondWith(caches.match(url.pathname, { cacheName: FILES_CACHE }).then((saved) => saved || fetch(request)))
  } else if (request.headers.get('RSC') === '1' || url.searchParams.has('_rsc')) {
    event.respondWith(openInApp(request, url))
  }
})
