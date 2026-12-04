import { NextResponse, type NextRequest } from 'next/server'
import { sanitizeRedirectPath } from '@/src/features/auth/services/redirectService'
import {
  AUTH_COOKIE_NAMES,
  getRequestOrigin,
  writeSessionCookies,
} from '@/src/services/auth'
import {
  AUTH_RATE_LIMITS,
  authRateLimitResponse,
  consumeIpRateLimit,
} from '@/src/services/authSecurity'
import { exchangeOAuthCode } from '@/src/services/supabaseAuthCore'

function clearOAuthCookies(response: NextResponse) {
  response.cookies.delete(AUTH_COOKIE_NAMES.oauthVerifier)
  response.cookies.delete(AUTH_COOKIE_NAMES.oauthRedirect)
}

function oauthErrorResponse(redirectPath: string) {
  const url = new URL('/sign-in', getRequestOrigin())
  url.searchParams.set('auth_status', 'error')
  url.searchParams.set('auth_type', 'oauth')
  url.searchParams.set('auth_error', 'No se pudo completar Google OAuth. Inténtalo de nuevo.')
  url.searchParams.set('redirect', redirectPath)

  const response = NextResponse.redirect(url)
  clearOAuthCookies(response)
  return response
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code')
  const verifier = request.cookies.get(AUTH_COOKIE_NAMES.oauthVerifier)?.value
  const redirectPath = sanitizeRedirectPath(
    request.cookies.get(AUTH_COOKIE_NAMES.oauthRedirect)?.value,
  )

  if (!code || code.length > 4096 || !verifier) {
    return oauthErrorResponse(redirectPath)
  }

  const ipLimit = await consumeIpRateLimit(request, AUTH_RATE_LIMITS.oauthExchangeIp)
  if (!ipLimit.allowed) return authRateLimitResponse(ipLimit)

  const { session, error } = await exchangeOAuthCode(code, verifier)

  if (error || !session) {
    if ((error?.status ?? 500) >= 500) {
      console.error('Supabase OAuth exchange failed.', { status: error?.status })
    }
    return oauthErrorResponse(redirectPath)
  }

  const response = NextResponse.redirect(new URL(redirectPath, getRequestOrigin()))
  writeSessionCookies(response.cookies, session)
  clearOAuthCookies(response)
  response.headers.set('Cache-Control', 'no-store, private')
  return response
}
