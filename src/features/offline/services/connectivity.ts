type Listener = () => void

/**
 * Whether the backend answers. `navigator.onLine` alone is not enough (it is
 * always true in an Android WebView without the network-state permission, and
 * true on a Wi-Fi with no internet), so the outcome of real requests decides.
 */
let reachable = typeof navigator === 'undefined' || navigator.onLine !== false
const listeners = new Set<Listener>()

const READ_TIMEOUT_MS = 10_000
const READ_RETRY_DELAY_MS = 400
const OFFLINE_NOTE_KEY = 'cesta_was_offline'
const OFFLINE_ERROR_NAME = 'Sin conexión'

export function isReachable() {
  return reachable
}

export function setReachable(next: boolean) {
  if (reachable === next) return
  reachable = next
  for (const listener of listeners) listener()
}

/** Remembers it for the next page of this visit, which then does not wait for the network again. */
export function noteOffline(offline: boolean) {
  try {
    if (offline) sessionStorage.setItem(OFFLINE_NOTE_KEY, '1')
    else sessionStorage.removeItem(OFFLINE_NOTE_KEY)
  } catch {
    // It only saves a short wait.
  }
}

export function wasOfflineOnLastPage() {
  try {
    return navigator.onLine === false || sessionStorage.getItem(OFFLINE_NOTE_KEY) === '1'
  } catch {
    return navigator.onLine === false
  }
}

export function subscribeToConnectivity(listener: Listener) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Its name and message are shown as they are: "Sin conexión: necesitas…". */
export function createOfflineError() {
  const error = new Error('necesitas internet para hacer esto.')
  error.name = OFFLINE_ERROR_NAME
  return error
}

/** True for errors that mean "no network", not "the server said no". */
export function isOfflineError(error: unknown) {
  const message = (error as { message?: unknown } | null)?.message
  const name = (error as { name?: unknown } | null)?.name
  return name === OFFLINE_ERROR_NAME || (typeof message === 'string' && message.startsWith(OFFLINE_ERROR_NAME))
}

/** `fetch` that keeps the reachable flag up to date. Reads also time out, so a dead signal does not hang the screen. */
export async function trackedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const method = (init?.method ?? 'GET').toUpperCase()
  const isRead = method === 'GET' || method === 'HEAD'
  const signal = init?.signal ?? (isRead && 'timeout' in AbortSignal ? AbortSignal.timeout(READ_TIMEOUT_MS) : undefined)
  const send = () => fetch(input, { ...init, signal })

  try {
    const response = await send().catch(async (error) => {
      // A read gets a second chance, so that a blink of the network is not "offline".
      if (!isRead || !reachable || signal?.aborted) throw error
      await new Promise((resolve) => setTimeout(resolve, READ_RETRY_DELAY_MS))
      return send()
    })
    setReachable(true)
    return response
  } catch (error) {
    // Cancelled on purpose; a timeout has its own name and does count.
    if ((error as { name?: string } | null)?.name === 'AbortError') throw error
    setReachable(false)
    throw createOfflineError()
  }
}
