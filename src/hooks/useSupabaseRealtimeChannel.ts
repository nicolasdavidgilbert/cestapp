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
    let attempt = 0
    let subscription: ReturnType<typeof supabase.channel> | null = null
    let timer: number | undefined

    const subscribe = () => {
      if (cancelled) return

      const current = supabase.channel(channel, {
        config: { private: true, broadcast: { self: false } },
      })
      subscription = current

      for (const eventName of eventKey.split('|')) {
        current.on('broadcast', { event: eventName }, (message) => {
          const payload = (message.payload ?? {}) as Record<string, unknown>
          const handler = handlersRef.current[eventName] as
            | ((payload: RealtimePayload & Record<string, unknown>) => void)
            | undefined
          handler?.({ ...payload, meta: { channel } })
        })
      }

      current.subscribe((status, error) => {
        if (cancelled || subscription !== current) return
        if (status === 'SUBSCRIBED') {
          attempt = 0
          return
        }
        if (status !== 'CHANNEL_ERROR' && status !== 'TIMED_OUT') return

        // Transient failures (for example Realtime still creating its daily
        // partitions) must not leave the screen without live updates.
        const delay = Math.min(30_000, 1_000 * 2 ** attempt)
        attempt += 1
        console.warn(
          logPrefix + ' Realtime ' + status + ' on ' + channel + ', retrying in ' + delay / 1000 + 's:',
          error?.message ?? '',
        )
        subscription = null
        void supabase.removeChannel(current)
        timer = window.setTimeout(subscribe, delay)
      })
    }

    // React Strict Mode mounts, cleans up, and mounts effects again in development.
    // Deferring acquisition lets that probe cancel before it produces network traffic.
    timer = window.setTimeout(subscribe, 0)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      if (subscription) void supabase.removeChannel(subscription)
    }
  }, [channel, eventKey, logPrefix, supabase])
}
