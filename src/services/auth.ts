import 'server-only'

import { cookies } from 'next/headers'
import {
  getAuthErrorMessage,
  getAuthErrorStatus,
  isInvalidAuthSessionError,
} from '@/src/utils/authErrors'
import {
  AUTH_COOKIE_SETTINGS,
  REFRESH_COOKIE_MAX_AGE_SECONDS,
} from '@/src/services/supabaseConfig'
import {
  createEphemeralAuthClient,
  toAppSession,
  type AppSession,
} from '@/src/services/supabaseAuthCore'

const isProduction = process.env.NODE_ENV === 'production'
const cookiePrefix = isProduction ? '__Host-' : ''

function getConfiguredAppOrigin() {
  const configuredOrigin = process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXT_PUBLIC_SITE_URL
  if (!configuredOrigin) {
    throw new Error('NEXT_PUBLIC_APP_URL is required for authentication redirects.')
  }

  const url = new URL(configuredOrigin)
  const isDevelopmentLoopback =
    !isProduction &&
    url.protocol === 'http:' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)

  if (
    (url.protocol !== 'https:' && !isDevelopmentLoopback) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error('NEXT_PUBLIC_APP_URL must be a trusted HTTPS origin without a path.')
  }

  return url.origin
}

const configuredAppOrigin = getConfiguredAppOrigin()

export const OAUTH_COOKIE_MAX_AGE_SECONDS = 60 * 10

export const AUTH_COOKIE_NAMES = {
  access: AUTH_COOKIE_SETTINGS.names.accessToken,
  refresh: AUTH_COOKIE_SETTINGS.names.refreshToken,
  oauthVerifier: `${cookiePrefix}cestapp_oauth_verifier`,
  oauthRedirect: `${cookiePrefix}cestapp_oauth_redirect`,
} as const

const legacyCookieNames = [
  'insforge_access_token',
  'insforge_refresh_token',
  'insforge_client_access_token',
  'insforge_client_refresh_token',
]

const oauthCookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax' as const,
  path: '/',
  priority: 'high' as const,
}

/** Stateless Supabase auth client for one server request. */
export function createServerAuthClient() {
  return createEphemeralAuthClient()
}

type CookieWriter = {
  set(name: string, value: string, options: Record<string, unknown>): unknown
}

/** Writes the session cookies on a cookie store or a NextResponse. */
export function writeSessionCookies(target: CookieWriter, session: AppSession) {
  target.set(AUTH_COOKIE_NAMES.access, session.accessToken, {
    ...AUTH_COOKIE_SETTINGS.options.accessToken,
    maxAge: Math.max(60, session.expiresIn),
  })
  target.set(AUTH_COOKIE_NAMES.refresh, session.refreshToken, {
    ...AUTH_COOKIE_SETTINGS.options.refreshToken,
    maxAge: REFRESH_COOKIE_MAX_AGE_SECONDS,
  })
}

export async function setSessionCookies(session: AppSession) {
  writeSessionCookies(await cookies(), session)
}

/** Renews a session from a refresh token. Supabase rotates the refresh token. */
export async function refreshSupabaseSession(refreshToken: string) {
  const { data, error } = await createServerAuthClient().auth.refreshSession({
    refresh_token: refreshToken,
  })
  return { session: error ? null : toAppSession(data.session), error }
}

/** Revokes only the session that owns these tokens (other devices stay signed in). */
export async function revokeSupabaseSession(accessToken: string, refreshToken: string) {
  const client = createServerAuthClient()
  const { error } = await client.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  })
  if (error) return
  await client.auth.signOut({ scope: 'local' })
}

export async function getAuthCookies() {
  const cookieStore = await cookies()
  return {
    accessToken: cookieStore.get(AUTH_COOKIE_NAMES.access)?.value,
    refreshToken: cookieStore.get(AUTH_COOKIE_NAMES.refresh)?.value,
  }
}

export async function clearAuthCookies() {
  const cookieStore = await cookies()
  for (const name of [AUTH_COOKIE_NAMES.access, AUTH_COOKIE_NAMES.refresh]) {
    cookieStore.set(name, '', { ...AUTH_COOKIE_SETTINGS.options.refreshToken, maxAge: 0 })
  }
  for (const name of legacyCookieNames) {
    cookieStore.delete(name)
  }
}

export async function setOAuthCookies(codeVerifier: string, redirectPath: string) {
  const cookieStore = await cookies()
  cookieStore.set(AUTH_COOKIE_NAMES.oauthVerifier, codeVerifier, {
    ...oauthCookieOptions,
    maxAge: OAUTH_COOKIE_MAX_AGE_SECONDS,
  })
  cookieStore.set(AUTH_COOKIE_NAMES.oauthRedirect, redirectPath, {
    ...oauthCookieOptions,
    maxAge: OAUTH_COOKIE_MAX_AGE_SECONDS,
  })
}

export async function getOAuthCookies() {
  const cookieStore = await cookies()
  return {
    codeVerifier: cookieStore.get(AUTH_COOKIE_NAMES.oauthVerifier)?.value,
    redirectPath: cookieStore.get(AUTH_COOKIE_NAMES.oauthRedirect)?.value,
  }
}

export async function clearOAuthCookies() {
  const cookieStore = await cookies()
  cookieStore.set(AUTH_COOKIE_NAMES.oauthVerifier, '', { ...oauthCookieOptions, maxAge: 0 })
  cookieStore.set(AUTH_COOKIE_NAMES.oauthRedirect, '', { ...oauthCookieOptions, maxAge: 0 })
}

export function getRequestOrigin() {
  return configuredAppOrigin
}

export function isTrustedAuthRequest(request: Request) {
  const origin = request.headers.get('origin')
  if (!origin) return !isProduction

  try {
    return new URL(origin).origin === configuredAppOrigin
  } catch {
    return false
  }
}

export function getErrorStatus(error: unknown) {
  return getAuthErrorStatus(error)
}

export function getErrorMessage(error: unknown, fallback: string) {
  return getAuthErrorMessage(error, fallback)
}

export function isInvalidSessionError(error: unknown) {
  return isInvalidAuthSessionError(error)
}
