import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import {
  AUTH_COOKIE_SETTINGS,
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
} from '@/src/services/supabaseConfig'

type ClientListener = () => void

const listeners = new Set<ClientListener>()

// Sessions are owned by the server routes (web cookies) or by the native
// NativeSession plugin. The browser client only borrows the current access
// token for PostgREST and Realtime, so supabase.auth is intentionally disabled.
let currentAccessToken: string | null = null

function createBrowserClient(): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    accessToken: async () => currentAccessToken,
  })
}

let currentClient = createBrowserClient()

export function getSupabaseClient() {
  return currentClient
}

function getBrowserAccessToken() {
  if (typeof document === 'undefined') return null

  const cookieName = AUTH_COOKIE_SETTINGS.names.accessToken
  for (const part of document.cookie.split(';')) {
    const [rawName, ...rawValue] = part.trim().split('=')
    if (rawName !== cookieName) continue

    const value = rawValue.join('=')
    try {
      return decodeURIComponent(value)
    } catch {
      return value
    }
  }

  return null
}

function applyAccessToken(accessToken: string) {
  currentAccessToken = accessToken
  void currentClient.realtime.setAuth(accessToken)
}

export function establishSupabaseSession(accessToken?: string) {
  const nextAccessToken = accessToken ?? getBrowserAccessToken()
  if (!nextAccessToken) return false

  applyAccessToken(nextAccessToken)
  return true
}

export function getCurrentAccessToken() {
  return currentAccessToken
}

export function refreshSupabaseClientSession(accessToken: string) {
  applyAccessToken(accessToken)
}

/** Drops the current identity and every realtime channel (sign-out, expiry). */
export function replaceSupabaseClient() {
  const previousClient = currentClient
  currentAccessToken = null
  currentClient = createBrowserClient()

  void previousClient.removeAllChannels()
  previousClient.realtime.disconnect()

  for (const listener of listeners) {
    listener()
  }

  return currentClient
}

export function subscribeToSupabaseClient(listener: ClientListener) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getSupabaseClientSnapshot(): SupabaseClient {
  return currentClient
}
