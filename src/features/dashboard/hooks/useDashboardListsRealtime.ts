'use client'

import { useMemo } from 'react'
import { useSupabaseRealtimeChannel, type RealtimeHandler } from '@/src/hooks/useSupabaseRealtimeChannel'
import type { DashboardListsRealtimeOptions, RealtimePayload } from '@/src/features/dashboard/types'
import { getUserListsChannel, isRemoteChannelPayload } from '@/src/features/dashboard/services/realtimeService'

export function useDashboardListsRealtime({ userId, onListsChanged }: DashboardListsRealtimeOptions) {
  const channel = userId ? getUserListsChannel(userId) : undefined

  const handlers = useMemo((): Record<string, RealtimeHandler> => {
    if (!channel) return {}
    return {
      user_lists_changed: (payload: RealtimePayload) => {
        if (isRemoteChannelPayload(payload, channel)) onListsChanged()
      },
    }
  }, [channel, onListsChanged])

  useSupabaseRealtimeChannel({ channel, handlers, logPrefix: '[Dashboard]' })
}
