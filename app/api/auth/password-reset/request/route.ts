import { getErrorStatus, getRequestOrigin } from '@/src/services/auth'
import {
  AUTH_RATE_LIMITS,
  authRateLimitResponse,
  consumeIdentityRateLimit,
  consumeIpRateLimit,
} from '@/src/services/authSecurity'
import { parsePasswordResetRequestInput } from '@/src/services/authInput'
import { runPasswordResetRequest } from '@/src/services/authProviderFlows'
import { readTrustedWebAuthJson } from '@/src/services/authRequest'
import { authJson } from '@/src/services/authResponse'

// Minimum answer time so a missing account (no email sent) does not answer
// noticeably faster than an existing one.
const MIN_RESPONSE_MS = 1500

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// Used by the web and by the Android app: the request does not create a session.
export async function POST(request: Request) {
  try {
    const prepared = await readTrustedWebAuthJson(request)
    if (!prepared.ok) return prepared.response
    const input = parsePasswordResetRequestInput(prepared.body)
    if (!input.ok) return authJson({ error: input.error }, 400)
    const { email } = input.value

    const [ipLimit, identityLimit] = await Promise.all([
      consumeIpRateLimit(request, AUTH_RATE_LIMITS.resetRequestIp),
      consumeIdentityRateLimit(email, AUTH_RATE_LIMITS.resetRequestIdentity),
    ])
    if (!ipLimit.allowed) return authRateLimitResponse(ipLimit)
    if (!identityLimit.allowed) return authRateLimitResponse(identityLimit)

    const [{ error }] = await Promise.all([
      runPasswordResetRequest(email, new URL('/recuperar-contrasena', getRequestOrigin()).toString()),
      sleep(MIN_RESPONSE_MS),
    ])

    // Never tell the caller whether the account exists or the email was sent.
    if (error) {
      console.error('Password reset request failed.', getErrorStatus(error), error.code ?? 'no-code')
    }
    return authJson({ ok: true })
  } catch {
    return authJson({ error: 'La solicitud no es válida.' }, 400)
  }
}
