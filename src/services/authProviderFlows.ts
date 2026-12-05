import 'server-only'

import { AuthError } from '@supabase/supabase-js'
import type { User } from '@/src/types/auth'
import { createServerAuthClient } from '@/src/services/auth'
import {
  SIGN_UP_METADATA_KEYS,
  toAppSession,
  toAppUser,
  type AppSession,
} from '@/src/services/supabaseAuthCore'
import { PRIVACY_POLICY_VERSION } from '@/src/features/legal/legalConfig'

export type ProviderAuthResult = {
  data: {
    user?: User
    session?: AppSession | null
    requireEmailVerification?: boolean
  } | null
  error: AuthError | null
}

export async function runPasswordSignIn(email: string, password: string): Promise<ProviderAuthResult> {
  const { data, error } = await createServerAuthClient().auth.signInWithPassword({ email, password })
  if (error) return { data: null, error }

  const session = toAppSession(data.session)
  return { data: { user: session?.user, session }, error: null }
}

export async function runPasswordSignUp(input: {
  email: string
  password: string
  name: string
  updateEmailsOptIn: boolean
  redirectTo: string
}): Promise<ProviderAuthResult> {
  const { data, error } = await createServerAuthClient().auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      // The signup_* keys are read once by the auth.users insert trigger
      // (sql/add-user-email-consent.sql), which stores the consent in
      // public.user_preferences with a server-side timestamp.
      data: {
        name: input.name,
        [SIGN_UP_METADATA_KEYS.updateEmailsOptIn]: input.updateEmailsOptIn,
        [SIGN_UP_METADATA_KEYS.privacyPolicyVersion]: PRIVACY_POLICY_VERSION,
      },
      emailRedirectTo: input.redirectTo,
    },
  })
  if (error) return { data: null, error }

  const session = toAppSession(data.session)
  if (!session) {
    // Email confirmation is enabled (or the address already exists): Supabase
    // returns no session and the user must enter the code from the email.
    return { data: { requireEmailVerification: true }, error: null }
  }
  return { data: { user: session.user, session }, error: null }
}

/**
 * Asks Supabase to email a recovery code. Supabase answers the same whether or
 * not the account exists, so callers must not reveal the outcome either.
 */
export async function runPasswordResetRequest(email: string, redirectTo: string) {
  const { error } = await createServerAuthClient().auth.resetPasswordForEmail(email, { redirectTo })
  return { error }
}

export type PasswordResetConfirmResult =
  | { ok: true }
  | { ok: false; reason: 'invalid_code' | 'weak_password' | 'same_password' | 'provider'; error: AuthError }

/**
 * Checks the recovery code and sets the new password in one server call, then
 * revokes every session of the account (including the short-lived recovery
 * one). No session is handed to the caller: the client signs in again with the
 * new password through the normal web or native route.
 */
export async function runPasswordResetConfirm(
  email: string,
  code: string,
  password: string,
): Promise<PasswordResetConfirmResult> {
  const client = createServerAuthClient()
  const verified = await client.auth.verifyOtp({ email, token: code, type: 'recovery' })
  if (verified.error || !verified.data.session) {
    // A Supabase outage is not the user's fault: do not count it as a wrong code.
    const providerDown = (verified.error?.status ?? 400) >= 500
    return {
      ok: false,
      reason: providerDown ? 'provider' : 'invalid_code',
      error: verified.error ?? new AuthError('No recovery session', 400, 'otp_expired'),
    }
  }

  const updated = await client.auth.updateUser({ password })
  if (updated.error) {
    // The code is already spent: drop the recovery session before answering.
    await client.auth.signOut({ scope: 'local' }).catch(() => undefined)
    const errorCode = updated.error.code
    return {
      ok: false,
      reason:
        errorCode === 'weak_password' ? 'weak_password' : errorCode === 'same_password' ? 'same_password' : 'provider',
      error: updated.error,
    }
  }

  // Sign out everywhere: other devices and the recovery session itself.
  const signOut = await client.auth.signOut({ scope: 'global' }).catch((error: unknown) => ({ error }))
  if (signOut.error) {
    // The password is already changed; report it so the revocation can be retried by hand.
    console.error('Password reset: global sign-out failed.', signOut.error instanceof AuthError ? signOut.error.status : 'unknown')
  }
  return { ok: true }
}

export async function runEmailVerification(email: string, code: string): Promise<ProviderAuthResult> {
  const { data, error } = await createServerAuthClient().auth.verifyOtp({
    email,
    token: code,
    type: 'email',
  })
  if (error) return { data: null, error }

  const session = toAppSession(data.session)
  return {
    data: { user: session?.user ?? (data.user ? toAppUser(data.user) : undefined), session },
    error: null,
  }
}
