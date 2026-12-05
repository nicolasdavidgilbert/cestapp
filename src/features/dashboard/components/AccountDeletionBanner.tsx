'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { formatAccountDeletionDate } from '@/src/features/dashboard/accountDeletion'
import { fetchAccountDeletionRequest } from '@/src/features/dashboard/services/preferencesService'

/** Reminds a user who signs in again that their account is scheduled for deletion. */
export function AccountDeletionBanner({ userId }: { userId: string }) {
  const [requestedAt, setRequestedAt] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void fetchAccountDeletionRequest(userId).then(({ data }) => {
      if (!cancelled) setRequestedAt(data?.account_deletion_requested_at ?? null)
    })
    return () => {
      cancelled = true
    }
  }, [userId])

  if (!requestedAt) return null

  return (
    <div role="status" className="flex flex-col gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between">
      <p className="text-foreground">
        Tu cuenta se eliminará el <strong>{formatAccountDeletionDate(requestedAt)}</strong>.
      </p>
      <Link href="/dashboard/profile" className="shrink-0 font-bold text-destructive hover:underline">
        Cancelar la eliminación
      </Link>
    </div>
  )
}
