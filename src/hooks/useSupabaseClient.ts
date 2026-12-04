'use client'

import { useSyncExternalStore } from 'react'
import {
  getSupabaseClientSnapshot,
  subscribeToSupabaseClient,
} from '@/src/services/supabase'

export function useSupabaseClient() {
  return useSyncExternalStore(
    subscribeToSupabaseClient,
    getSupabaseClientSnapshot,
    getSupabaseClientSnapshot,
  )
}
