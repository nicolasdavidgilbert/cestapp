import 'server-only'

import type { AuthError } from '@supabase/supabase-js'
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
