'use client'

import { useEffect, useRef } from 'react'
import { useSupabaseClient } from '@/src/hooks/useSupabaseClient'
import type { RealtimePayload } from '@/src/types/realtime'

/**
 * Handlers declare the payload shape they expect for their event; the payload
 * comes from the network, so each handler is responsible for its own checks.
 */
export type RealtimeHandler = (payload: never) => void

type UseSupabaseRealtimeChannelOptions = {
  channel?: string
  /** Broadcast event name -> handler. Only the event names affect the subscription. */
  handlers: Record<string, RealtimeHandler>
  logPrefix: string
}

export function useSupabaseRealtimeChannel({
  channel,
  handlers,
  logPrefix,
}: UseSupabaseRealtimeChannelOptions) {
  const supabase = useSupabaseClient()
  const handlersRef = useRef(handlers)
  const eventKey = Object.keys(handlers).sort().join('|')

  useEffect(() => {
    handlersRef.current = handlers
  }, [handlers])

  useEffect(() => {
    if (!channel || !eventKey) return

    let cancelled = false
    let subscription: ReturnType<typeof supabase.channel> | null = null

    // React Strict Mode mounts, cleans up, and mounts effects again in development.
    // Deferring acquisition lets that probe cancel before it produces network traffic.
    const subscribeTimeout = window.setTimeout(() => {
      if (cancelled) return

      subscription = supabase.channel(channel, {
        config: { private: true, broadcast: { self: false } },
      })

      for (const eventName of eventKey.split('|')) {
        subscription.on('broadcast', { event: eventName }, (message) => {
          const payload = (message.payload ?? {}) as Record<string, unknown>
          const handler = handlersRef.current[eventName] as
            | ((payload: RealtimePayload & Record<string, unknown>) => void)
            | undefined
          handler?.({ ...payload, meta: { channel } })
        })
      }

      subscription.subscribe((status, error) => {
        if (cancelled || status === 'SUBSCRIBED' || status === 'CLOSED') return
        console.error(logPrefix + ' Failed to subscribe to ' + channel + ':', status, error?.message ?? '')
      })
    }, 0)

    return () => {
      cancelled = true
      window.clearTimeout(subscribeTimeout)
      if (subscription) void supabase.removeChannel(subscription)
    }
  }, [channel, eventKey, logPrefix, supabase])
}
