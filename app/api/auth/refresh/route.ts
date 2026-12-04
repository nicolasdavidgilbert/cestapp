import {
  clearAuthCookies,
  getAuthCookies,
  isInvalidSessionError,
  isTrustedAuthRequest,
  refreshSupabaseSession,
  setSessionCookies,
} from '@/src/services/auth'
import { authJson } from '@/src/services/authResponse'
import {
  AUTH_RATE_LIMITS,
  authRateLimitResponse,
  consumeIpRateLimit,
} from '@/src/services/authSecurity'

export async function POST(request: Request) {
  if (!isTrustedAuthRequest(request)) {
    return authJson({ error: 'Origen de solicitud no permitido.' }, 403)
  }

  const ipLimit = await consumeIpRateLimit(request, AUTH_RATE_LIMITS.refreshIp)
  if (!ipLimit.allowed) return authRateLimitResponse(ipLimit)

  const { refreshToken } = await getAuthCookies()
  if (!refreshToken || refreshToken.length > 8192) {
    await clearAuthCookies()
    return authJson({ error: 'No hay una sesión activa.' }, 401)
  }

  const { session, error } = await refreshSupabaseSession(refreshToken)
  if (error || !session) {
    if (!error || isInvalidSessionError(error)) {
      await clearAuthCookies()
      return authJson({ error: 'La sesión ha caducado.' }, 401)
    }
    return authJson({ error: 'No se pudo renovar la sesión.' }, 502)
  }

  await setSessionCookies(session)
  return authJson({ user: session.user, accessToken: session.accessToken })
}
