import {
  createClient,
  type Provider,
  type Session,
  type SupportedStorage,
  type User as SupabaseUser,
} from '@supabase/supabase-js'
import type { User, UserProfile } from '@/src/types/auth'
import {
  SUPABASE_AUTHORIZE_PATH,
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
} from '@/src/services/supabaseConfig'

const AUTH_STORAGE_KEY = 'cestapp-auth'

export type AppSession = {
  user: User
  accessToken: string
  refreshToken: string
  expiresIn: number
}

function createMemoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial))
  const storage: SupportedStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value)
    },
    removeItem: (key) => {
      values.delete(key)
    },
  }
  return { storage, values }
}

/**
 * A short-lived auth client that never persists anything outside this call.
 * Sessions live in the app's own cookies or native secure storage instead.
 */
export function createEphemeralAuthClient() {
  const { storage } = createMemoryStorage()
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      storage,
      storageKey: AUTH_STORAGE_KEY,
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
}

/** Updates user_metadata (the app's profile) with the caller's own token. */
export async function updateUserProfile(
  accessToken: string,
  profile: Record<string, unknown>,
): Promise<{ user: User | null; error: AuthProviderError | null }> {
  try {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      method: 'PUT',
      cache: 'no-store',
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ data: profile }),
    })
    const payload = (await response.json().catch(() => null)) as
      | (Partial<SupabaseUser> & { error_code?: string; msg?: string })
      | null

    if (!response.ok || !payload?.id) {
      return {
        user: null,
        error: {
          status: response.ok ? 502 : response.status,
          code: payload?.error_code,
          message: payload?.msg ?? 'No se pudo actualizar el perfil.',
        },
      }
    }
    return { user: toAppUser(payload as SupabaseUser), error: null }
  } catch {
    return { user: null, error: { status: 503, message: 'No se pudo conectar con Supabase.' } }
  }
}

/**
 * user_metadata keys only used to hand the sign-up choices to the database
 * trigger. They are not part of the editable profile, so they are hidden from
 * the app; the source of truth is public.user_preferences.
 */
export const SIGN_UP_METADATA_KEYS = {
  updateEmailsOptIn: 'signup_update_emails_opt_in',
  privacyPolicyVersion: 'signup_privacy_policy_version',
} as const

export function toAppUser(user: SupabaseUser): User {
  const profile = { ...(user.user_metadata ?? {}) } as UserProfile
  for (const key of Object.values(SIGN_UP_METADATA_KEYS)) delete profile[key]
  const providers = Array.isArray(user.app_metadata?.providers)
    ? (user.app_metadata.providers as unknown[]).filter((p): p is string => typeof p === 'string')
    : user.app_metadata?.provider
      ? [String(user.app_metadata.provider)]
      : []

  return {
    id: user.id,
    email: user.email ?? '',
    emailVerified: Boolean(user.email_confirmed_at),
    providers,
    createdAt: user.created_at,
    updatedAt: user.updated_at,
    profile,
    metadata: null,
    name: typeof profile.name === 'string' ? profile.name : undefined,
  }
}

export function toAppSession(session: Session | null | undefined): AppSession | null {
  if (!session?.access_token || !session.refresh_token || !session.user) return null
  return {
    user: toAppUser(session.user),
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresIn: session.expires_in,
  }
}

export type AuthProviderError = { status: number; code?: string; message: string }

function base64Url(bytes: Uint8Array) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function createPkcePair() {
  const codeVerifier = base64Url(crypto.getRandomValues(new Uint8Array(48)))
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codeVerifier))
  return { codeVerifier, codeChallenge: base64Url(new Uint8Array(digest)) }
}

/**
 * Builds a PKCE authorize URL for GoTrue and returns the verifier the caller
 * must keep until the callback. The verifier never leaves the caller.
 */
export async function createOAuthChallenge(provider: Provider, redirectTo: string) {
  const { codeVerifier, codeChallenge } = await createPkcePair()
  const url = new URL(`${SUPABASE_URL}${SUPABASE_AUTHORIZE_PATH}`)
  url.searchParams.set('provider', provider)
  url.searchParams.set('redirect_to', redirectTo)
  url.searchParams.set('code_challenge', codeChallenge)
  url.searchParams.set('code_challenge_method', 's256')
  return { url: url.toString(), codeVerifier }
}

export async function exchangeOAuthCode(
  code: string,
  codeVerifier: string,
): Promise<{ session: AppSession | null; error: AuthProviderError | null }> {
  try {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=pkce`, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ auth_code: code, code_verifier: codeVerifier }),
    })
    const payload = (await response.json().catch(() => null)) as
      | (Partial<Session> & { error_code?: string; msg?: string; error_description?: string })
      | null

    if (!response.ok) {
      return {
        session: null,
        error: {
          status: response.status,
          code: payload?.error_code,
          message: payload?.msg ?? payload?.error_description ?? 'No se pudo completar OAuth.',
        },
      }
    }

    const session = toAppSession(payload as Session)
    return session
      ? { session, error: null }
      : { session: null, error: { status: 502, message: 'Supabase no devolvió una sesión válida.' } }
  } catch {
    return { session: null, error: { status: 503, message: 'No se pudo conectar con Supabase.' } }
  }
}
