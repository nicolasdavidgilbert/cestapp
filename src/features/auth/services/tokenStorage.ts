import { sanitizeRedirectPath } from '@/src/features/auth/services/redirectService'
import { isInvalidAuthSessionError } from '@/src/utils/authErrors'

export const SESSION_REFRESH_INTERVAL_MS = 8 * 60 * 1000

export function isProtectedPath(pathname: string) {
  return pathname.startsWith('/dashboard') || pathname.startsWith('/products') || pathname.startsWith('/invite')
}

export function redirectToLogin() {
  if (typeof window === 'undefined') return
  const pathname = window.location.pathname
  if (pathname.startsWith('/sign-in')) return

  const redirect = sanitizeRedirectPath(pathname + (window.location.search || '') + (window.location.hash || ''))
  const params = new URLSearchParams()
  params.set('redirect', redirect)
  params.set('session_expired', '1')
  window.location.replace('/sign-in?' + params.toString())
}

export function isAuthSessionError(error: unknown) {
  return isInvalidAuthSessionError(error)
}
