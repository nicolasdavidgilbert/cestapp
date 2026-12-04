import { refreshSupabaseSession, revokeSupabaseSession } from '@/src/services/auth'
import { nativeJson } from '@/src/services/nativeAuth'
import { readTrustedNativeAuthJson } from '@/src/services/authRequest'

export async function POST(request: Request) {
  const prepared = await readTrustedNativeAuthJson(request)
  if (!prepared.ok) return prepared.response

  const refreshToken = typeof prepared.body.refreshToken === 'string' ? prepared.body.refreshToken : ''

  if (refreshToken && refreshToken.length <= 8192) {
    const { session } = await refreshSupabaseSession(refreshToken)
    if (session) {
      await revokeSupabaseSession(session.accessToken, session.refreshToken).catch(() => undefined)
    }
  }

  return nativeJson({ success: true })
}
