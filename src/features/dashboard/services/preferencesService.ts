import { getSupabaseClient } from '@/src/services/supabase'
import { PRIVACY_POLICY_VERSION } from '@/src/features/legal/legalConfig'

export type EmailPreferences = {
  update_emails_opt_in: boolean
  update_emails_changed_at: string
}

const EMAIL_PREFERENCES_COLUMNS = 'update_emails_opt_in, update_emails_changed_at'

/** Reads the caller's own row; RLS hides every other user's preferences. */
export function fetchEmailPreferences(userId: string) {
  return getSupabaseClient()
    .from('user_preferences')
    .select(EMAIL_PREFERENCES_COLUMNS)
    .eq('user_id', userId)
    .maybeSingle<EmailPreferences>()
}

/**
 * Changes the consent for update emails. The database sets the timestamp and
 * the source ("profile") and records the change in its consent history.
 */
export function updateEmailPreferences(userId: string, optIn: boolean) {
  return getSupabaseClient()
    .from('user_preferences')
    .update({
      update_emails_opt_in: optIn,
      update_emails_policy_version: PRIVACY_POLICY_VERSION,
    })
    .eq('user_id', userId)
    .select(EMAIL_PREFERENCES_COLUMNS)
    .single<EmailPreferences>()
}

/** Pending account deletion of the caller, if any (requested date). */
export function fetchAccountDeletionRequest(userId: string) {
  return getSupabaseClient()
    .from('user_preferences')
    .select('account_deletion_requested_at')
    .eq('user_id', userId)
    .maybeSingle<{ account_deletion_requested_at: string | null }>()
}

/**
 * Schedules the deletion of the caller's account. The database erases or
 * anonymises everything ACCOUNT_DELETION_DAYS days later unless it is cancelled.
 * Returns the request date (repeating the call keeps the original date).
 */
export function requestAccountDeletion() {
  return getSupabaseClient().rpc('request_account_deletion')
}

/** Cancels a pending account deletion. */
export function cancelAccountDeletion() {
  return getSupabaseClient().rpc('cancel_account_deletion')
}
