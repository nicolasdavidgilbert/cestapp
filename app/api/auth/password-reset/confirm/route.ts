import { clearAuthCookies, getErrorStatus } from '@/src/services/auth'
import {
  AUTH_RATE_LIMITS,
  authRateLimitResponse,
  checkIdentityRateLimit,
  clearIdentityFailures,
  consumeIpRateLimit,
  recordIdentityFailure,
} from '@/src/services/authSecurity'
import { MIN_PASSWORD_LENGTH, parsePasswordResetConfirmInput } from '@/src/services/authInput'
import { runPasswordResetConfirm } from '@/src/services/authProviderFlows'
import { readTrustedWebAuthJson } from '@/src/services/authRequest'
import { authJson } from '@/src/services/authResponse'

const INVALID_CODE_MESSAGE = 'El código no es válido o ha caducado. Pide uno nuevo.'

// Used by the web and by the Android app. It changes the password and signs the
// account out everywhere, but issues no session: the client then signs in with
// the new password through its usual route (web cookies or native storage).
export async function POST(request: Request) {
  try {
    const prepared = await readTrustedWebAuthJson(request)
    if (!prepared.ok) return prepared.response
    const input = parsePasswordResetConfirmInput(prepared.body)
    if (!input.ok) return authJson({ error: input.error }, 400)
    const { email, code, password } = input.value

    const [ipLimit, identityLimit] = await Promise.all([
      consumeIpRateLimit(request, AUTH_RATE_LIMITS.resetConfirmIp),
      checkIdentityRateLimit(email, AUTH_RATE_LIMITS.resetConfirmIdentity),
    ])
    if (!ipLimit.allowed) return authRateLimitResponse(ipLimit)
    if (!identityLimit.allowed) return authRateLimitResponse(identityLimit)

    const result = await runPasswordResetConfirm(email, code, password)

    if (!result.ok) {
      if (result.reason === 'invalid_code') {
        const failureLimit = await recordIdentityFailure(email, AUTH_RATE_LIMITS.resetConfirmIdentity)
        if (!failureLimit.allowed) return authRateLimitResponse(failureLimit)
        return authJson({ error: INVALID_CODE_MESSAGE }, 400)
      }

      if (result.reason === 'provider') {
        console.error('Password reset failed at the provider.', getErrorStatus(result.error), result.error.code ?? 'no-code')
        return authJson({ error: 'No se pudo cambiar la contraseña. Espera unos minutos, pide un código nuevo e inténtalo otra vez.' }, 502)
      }

      // The code was valid (and is now spent) but the password was refused.
      await clearIdentityFailures(email, AUTH_RATE_LIMITS.resetConfirmIdentity)
      if (result.reason === 'weak_password') {
        return authJson({ error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres. Pide un código nuevo.` }, 422)
      }
      return authJson({ error: 'La nueva contraseña debe ser distinta de la anterior. Pide un código nuevo.' }, 422)
    }

    await clearIdentityFailures(email, AUTH_RATE_LIMITS.resetConfirmIdentity)
    // Every session was revoked: drop this browser's cookies too.
    await clearAuthCookies()
    return authJson({ ok: true })
  } catch {
    return authJson({ error: 'La solicitud no es válida.' }, 400)
  }
}
