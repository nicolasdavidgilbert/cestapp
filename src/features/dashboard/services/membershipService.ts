import { getCurrentAccessToken, getSupabaseClient } from '@/src/services/supabase'
import type { ShoppingList } from '@/src/features/dashboard/types'
import { isOfflineError } from '@/src/features/offline/services/connectivity'
import { removeListSnapshot, updateSavedLists } from '@/src/features/offline/services/offlineStorage'
import { allLocalOpsSince } from '@/src/features/offline/services/syncEngine'
import { getListChannel, publishRealtimeEvent, publishUserListsChanged } from '@/src/features/dashboard/services/realtimeService'

const EMAIL_TIMEOUT_MS = 15000

/** Emails someone just added to a list. False if it was not sent; they have access all the same. */
export async function sendInviteEmail(listId: string, userId: string) {
  try {
    const response = await fetch('/api/lists/invite-email', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getCurrentAccessToken() ?? ''}` },
      body: JSON.stringify({ listId, userId }),
      signal: AbortSignal.timeout(EMAIL_TIMEOUT_MS),
    })
    const result = (await response.json()) as { sent?: boolean }
    return result.sent === true
  } catch {
    return false
  }
}

/** Who belongs to a list is only changed with a connection, and once the rest has been sent. */
function unsentChangesError(listId: string) {
  const unsent = allLocalOpsSince(Infinity).some((op) => op.listId === listId)
  return unsent ? 'Hay cambios de esta lista sin enviar. Espera a que se envíen y vuelve a intentarlo.' : null
}

function describeError(error: { message: string }, offlineMessage: string) {
  return isOfflineError(error) ? offlineMessage : error.message
}

/** Stops being a member of someone else's list. Resolves to the error to show, or null. */
export async function leaveList(list: ShoppingList, userId: string) {
  const unsent = unsentChangesError(list.id)
  if (unsent) return unsent

  const { error } = await getSupabaseClient().from('list_shares').delete().eq('list_id', list.id).eq('user_id', userId)
  if (error) return describeError(error, 'Necesitas conexión para salir de la lista.')

  removeListSnapshot(userId, list.id)
  updateSavedLists(userId, (lists) => lists.filter((saved) => saved.id !== list.id))
  void publishUserListsChanged(list.owner_id, list.id, 'unshared', userId)
  return null
}

/** Makes a member the owner; the current one stays as a member. Resolves to the error to show, or null. */
export async function transferList(list: ShoppingList, userId: string, newOwnerId: string) {
  const unsent = unsentChangesError(list.id)
  if (unsent) return unsent

  const { error } = await getSupabaseClient().rpc('transfer_list_ownership', { target_list_id: list.id, new_owner_id: newOwnerId })
  if (error) return describeError(error, 'Necesitas conexión para cambiar de dueño.')

  updateSavedLists(userId, (lists) => lists.map((saved) => (saved.id === list.id ? { ...saved, owner_id: newOwnerId, access: 'shared' } : saved)))
  // Whoever has the list open finds out there; the new owner, also in their dashboard.
  void publishRealtimeEvent(getListChannel(list.id), 'list_changed', { action: 'owner_changed', list_id: list.id, user_id: userId, timestamp: new Date().toISOString() })
  void publishUserListsChanged(newOwnerId, list.id, 'updated', userId)
  return null
}
