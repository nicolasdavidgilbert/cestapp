import { getRequestOrigin } from '@/src/services/auth'
import { readTrustedWebAuthJson } from '@/src/services/authRequest'
import { authJson } from '@/src/services/authResponse'
import { AUTH_RATE_LIMITS, consumeIdentityRateLimit } from '@/src/services/authSecurity'
import { sendInviteEmail } from '@/src/services/inviteEmail'
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/src/services/supabaseConfig'

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

type AuthUser = { id: string; email?: string; user_metadata?: { name?: unknown } }
type Member = { user_id: string; shared_email: string | null }

/** Everything is read as the user who asks, so the database decides what they may see. */
async function readAsUser<T>(accessToken: string, path: string, body?: unknown): Promise<T | null> {
  const response = await fetch(SUPABASE_URL + path, {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => null)
  return response?.ok ? ((await response.json().catch(() => null)) as T | null) : null
}

/**
 * Emails someone who has just been added to a list. The address is never taken
 * from the request: only the members of a list owned by the caller can get it.
 */
export async function POST(request: Request) {
  const prepared = await readTrustedWebAuthJson(request)
  if (!prepared.ok) return prepared.response

  const { listId, userId } = prepared.body
  if (typeof listId !== 'string' || !UUID.test(listId) || typeof userId !== 'string' || !UUID.test(userId)) {
    return authJson({ error: 'La invitación no es válida.' }, 400)
  }
  const accessToken = request.headers.get('authorization')?.match(/^Bearer (\S+)$/)?.[1]
  const sender = accessToken ? await readAsUser<AuthUser>(accessToken, '/auth/v1/user') : null
  if (!accessToken || !sender?.email) return authJson({ error: 'No hay una sesión activa.' }, 401)

  const [members, lists] = await Promise.all([
    readAsUser<Member[]>(accessToken, '/rest/v1/rpc/list_share_members', { target_list_id: listId }),
    readAsUser<{ name: string }[]>(accessToken, `/rest/v1/shopping_lists?select=name&id=eq.${listId}`),
  ])
  const to = members?.find((member) => member.user_id === userId)?.shared_email
  if (!to || !lists?.[0]) return authJson({ error: 'Esa persona no es miembro de una lista tuya.' }, 403)

  // Removing and adding someone again must not fill their inbox.
  for (const [key, limit] of [
    [sender.id, AUTH_RATE_LIMITS.inviteEmailSender],
    [`${listId}:${userId}`, AUTH_RATE_LIMITS.inviteEmailList],
    [userId, AUTH_RATE_LIMITS.inviteEmailRecipient],
  ] as const) {
    if (!(await consumeIdentityRateLimit(key, limit)).allowed) return authJson({ sent: false })
  }

  const name = sender.user_metadata?.name
  const sent = await sendInviteEmail({
    to,
    senderName: typeof name === 'string' ? name : '',
    senderEmail: sender.email,
    listName: lists[0].name,
    listUrl: `${getRequestOrigin()}/dashboard/${listId}`,
  })
  return authJson({ sent })
}
