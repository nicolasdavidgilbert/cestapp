import { getSupabaseClient } from '@/src/services/supabase'
import type { RealtimePayload } from '@/src/types/realtime'

export function getListChannel(listId: string) {
  return 'list:' + listId
}

export function getUserListsChannel(userId: string) {
  return 'user:' + userId + ':lists'
}

export function getRealtimePayloadChannel(payload: RealtimePayload) {
  return payload.meta?.channel?.replace(/^realtime:/, '')
}

export function isRemoteChannelPayload(
  payload: RealtimePayload,
  channel: string,
  currentUserId?: string,
) {
  // Channels use broadcast.self = false, so the sender never receives its own
  // events; senderId is kept as an extra guard for payloads that carry it.
  return (
    getRealtimePayloadChannel(payload) === channel &&
    (!currentUserId || payload.meta?.senderId !== currentUserId)
  )
}

export async function publishRealtimeEvent(
  channel: string,
  eventName: string,
  payload: Record<string, unknown>,
) {
  const supabase = getSupabaseClient()
  const joined = supabase
    .getChannels()
    .find((candidate) => candidate.topic === 'realtime:' + channel && candidate.state === 'joined')

  if (joined) {
    await joined.send({ type: 'broadcast', event: eventName, payload })
    return
  }

  // Not subscribed to this channel (for example another user's dashboard):
  // publish through the REST broadcast endpoint, authorised by RLS.
  const transient = supabase.channel(channel, { config: { private: true } })
  try {
    await transient.httpSend(eventName, payload)
  } catch (error) {
    console.warn('[Realtime] Could not publish ' + eventName + ' to ' + channel, error)
  } finally {
    void supabase.removeChannel(transient)
  }
}

export function publishUserListsChanged(
  targetUserId: string,
  listId: string,
  action: string,
  by?: string,
) {
  return publishRealtimeEvent(getUserListsChannel(targetUserId), 'user_lists_changed', {
    list_id: listId,
    action,
    by,
    timestamp: new Date().toISOString(),
  })
}
