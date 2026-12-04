import { sanitizeRedirectPath } from '@/src/features/auth/services/redirectService'
import { getRequestOrigin, setOAuthCookies } from '@/src/services/auth'
import { createOAuthChallenge } from '@/src/services/supabaseAuthCore'
import {
  AUTH_RATE_LIMITS,
  authRateLimitResponse,
  consumeIpRateLimit,
} from '@/src/services/authSecurity'
import { readTrustedWebAuthJson } from '@/src/services/authRequest'
import { authJson } from '@/src/services/authResponse'

const supportedProviders = new Set(['google', 'github'] as const)

function isSupportedProvider(provider: string): provider is 'google' | 'github' {
  return supportedProviders.has(provider as 'google' | 'github')
}

export async function POST(request: Request) {
  try {
    const prepared = await readTrustedWebAuthJson(request)
    if (!prepared.ok) return prepared.response

    const body = prepared.body
    const provider = typeof body.provider === 'string' ? body.provider : ''
    const redirectPath = sanitizeRedirectPath(typeof body.redirect === 'string' ? body.redirect : null)

    if (!isSupportedProvider(provider)) {
      return authJson({ error: 'Proveedor OAuth no permitido.' }, 400)
    }

    const ipLimit = await consumeIpRateLimit(request, AUTH_RATE_LIMITS.oauthStartIp)
    if (!ipLimit.allowed) return authRateLimitResponse(ipLimit)

    const challenge = await createOAuthChallenge(
      provider,
      new URL('/api/auth/oauth/callback', getRequestOrigin()).toString(),
    )

    await setOAuthCookies(challenge.codeVerifier, redirectPath)
    return authJson({ url: challenge.url })
  } catch {
    return authJson({ error: 'La solicitud OAuth no es válida.' }, 400)
  }
}
