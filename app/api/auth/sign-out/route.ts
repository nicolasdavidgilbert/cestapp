import {
  clearAuthCookies,
  clearOAuthCookies,
  getAuthCookies,
  revokeSupabaseSession,
} from '@/src/services/auth'
import { readTrustedWebAuthJson } from '@/src/services/authRequest'
import { authJson } from '@/src/services/authResponse'

export async function POST(request: Request) {
  const prepared = await readTrustedWebAuthJson(request)
  if (!prepared.ok) return prepared.response

  const { accessToken, refreshToken } = await getAuthCookies()
  if (accessToken && refreshToken) {
    await revokeSupabaseSession(accessToken, refreshToken).catch(() => undefined)
  }

  await Promise.all([clearAuthCookies(), clearOAuthCookies()])
  return authJson({ success: true })
}
