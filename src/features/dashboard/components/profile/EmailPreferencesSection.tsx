'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  fetchEmailPreferences,
  updateEmailPreferences,
  type EmailPreferences,
} from '@/src/features/dashboard/services/preferencesService'
import { PRIVACY_POLICY_PATH } from '@/src/features/legal/legalConfig'

const changedAtFormatter = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; preferences: EmailPreferences }
  | { status: 'error' }

/** Lets the user accept or decline emails about app updates (opt-in). */
export function EmailPreferencesSection({ userId }: { userId: string }) {
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    void fetchEmailPreferences(userId).then(({ data, error: fetchError }) => {
      if (cancelled) return
      setState(
        fetchError
          ? { status: 'error' }
          : {
              status: 'ready',
              // No row yet means the default: not subscribed.
              preferences: data ?? { update_emails_opt_in: false, update_emails_changed_at: '' },
            },
      )
    })
    return () => {
      cancelled = true
    }
  }, [userId])

  async function handleToggle() {
    if (state.status !== 'ready' || saving) return
    const nextValue = !state.preferences.update_emails_opt_in

    setSaving(true)
    setError('')
    const { data, error: updateError } = await updateEmailPreferences(userId, nextValue)
    if (updateError || !data) {
      setError('No se pudo guardar tu preferencia. Inténtalo de nuevo.')
    } else {
      setState({ status: 'ready', preferences: data })
    }
    setSaving(false)
  }

  const optedIn = state.status === 'ready' && state.preferences.update_emails_opt_in
  const changedAt =
    state.status === 'ready' && state.preferences.update_emails_changed_at
      ? changedAtFormatter.format(new Date(state.preferences.update_emails_changed_at))
      : null

  return (
    <section className="space-y-4 rounded-3xl border border-border bg-muted/20 p-6 backdrop-blur-md sm:rounded-[2.5rem] sm:p-10">
      <span className="ml-1 text-[10px] font-bold tracking-[0.3em] text-secondary uppercase">Comunicaciones</span>

      <div className="flex items-start justify-between gap-4 pt-2">
        <div className="space-y-1">
          <p id="update-emails-label" className="text-sm font-semibold text-foreground">
            Correos con novedades de Cesta++
          </p>
          <p id="update-emails-description" className="text-xs leading-relaxed text-muted-foreground">
            Te avisaremos de nuevas funciones y mejoras de la app. Es opcional: los correos necesarios para
            tu cuenta, como los códigos de verificación, te llegan igualmente.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={optedIn}
          aria-labelledby="update-emails-label"
          aria-describedby="update-emails-description"
          onClick={handleToggle}
          disabled={state.status !== 'ready' || saving}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
            optedIn ? 'border-secondary/40 bg-secondary' : 'border-border bg-muted/60'
          }`}
        >
          <span
            aria-hidden="true"
            className={`inline-block size-5 rounded-full bg-background shadow transition-transform ${
              optedIn ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      <p className="text-xs text-muted-foreground" aria-live="polite">
        {state.status === 'loading' && 'Cargando tu preferencia...'}
        {state.status === 'error' && 'No se pudo cargar tu preferencia.'}
        {state.status === 'ready' &&
          (optedIn
            ? `Suscrito${changedAt ? ` desde el ${changedAt}` : ''}.`
            : `No suscrito${changedAt ? ` (última modificación: ${changedAt})` : ''}.`)}
      </p>

      {error && (
        <div className="rounded-xl border border-destructive/20 bg-destructive/10 px-4 py-2.5 text-xs font-medium text-destructive">
          {error}
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Más información en la{' '}
        <Link href={PRIVACY_POLICY_PATH} className="font-semibold text-secondary hover:underline">
          Política de privacidad
        </Link>
        .
      </p>
    </section>
  )
}
