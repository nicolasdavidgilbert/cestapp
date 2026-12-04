'use client'

import { useMemo } from 'react'
import { useSupabaseRealtimeChannel, type RealtimeHandler } from '@/src/hooks/useSupabaseRealtimeChannel'
import type { ListChangedRealtimePayload, ListRealtimeProps } from '@/src/features/dashboard/types'
import { getListChannel, isRemoteChannelPayload } from '@/src/features/dashboard/services/realtimeService'

export function useListRealtime({
  listId,
  userId,
  canManageMembers,
  onListChanged,
  onMembersChanged,
  onInviteLinksChanged,
}: ListRealtimeProps) {
  const channel = listId && userId ? getListChannel(listId) : undefined

  const handlers = useMemo((): Record<string, RealtimeHandler> => {
    if (!channel) return {}

    const base = {
      list_changed: (payload: ListChangedRealtimePayload) => {
        if (!isRemoteChannelPayload(payload, channel, userId)) return
        onListChanged(payload)
      },
    }
    if (!canManageMembers) return base

    return {
      ...base,
      members_changed: (payload: ListChangedRealtimePayload) => {
        if (!isRemoteChannelPayload(payload, channel, userId)) return
        onMembersChanged()
      },
      invite_links_changed: (payload: ListChangedRealtimePayload) => {
        if (!isRemoteChannelPayload(payload, channel, userId)) return
        onInviteLinksChanged()
      },
    }
  }, [canManageMembers, channel, onInviteLinksChanged, onListChanged, onMembersChanged, userId])

  useSupabaseRealtimeChannel({ channel, handlers, logPrefix: '[ListRealtime]' })
}
