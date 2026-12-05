'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { formatAccountDeletionDate } from '@/src/features/dashboard/accountDeletion'
import {
  cancelAccountDeletion,
  fetchAccountDeletionRequest,
  requestAccountDeletion,
} from '@/src/features/dashboard/services/preferencesService'
import { ACCOUNT_DELETION_DAYS, PRIVACY_POLICY_PATH } from '@/src/features/legal/legalConfig'

const CONFIRMATION_WORD = 'ELIMINAR'

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; requestedAt: string | null }
  | { status: 'error' }

/**
 * Lets the user delete their own account. The request is stored in the database and carried out
 * ACCOUNT_DELETION_DAYS days later by a scheduled job; until then it can be cancelled here.
 */
export function DeleteAccountSection({ userId, onDeletionRequested }: { userId: string; onDeletionRequested: () => Promise<void> }) {
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [confirming, setConfirming] = useState(false)
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    void fetchAccountDeletionRequest(userId).then(({ data, error: fetchError }) => {
      if (cancelled) return
      setState(fetchError ? { status: 'error' } : { status: 'ready', requestedAt: data?.account_deletion_requested_at ?? null })
    })
    return () => {
      cancelled = true
    }
  }, [userId])

  async function handleRequest() {
    if (busy || confirmation.trim().toUpperCase() !== CONFIRMATION_WORD) return
    setBusy(true)
    setError('')
    const { error: requestError } = await requestAccountDeletion()
    if (requestError) {
      setError('No se pudo solicitar la eliminación. Inténtalo de nuevo.')
      setBusy(false)
      return
    }
    // Close the session: the account stays recoverable until the deletion date.
    await onDeletionRequested()
  }

  async function handleCancel() {
    if (busy) return
    setBusy(true)
    setError('')
    const { error: cancelError } = await cancelAccountDeletion()
    if (cancelError) {
      setError('No se pudo cancelar la eliminación. Inténtalo de nuevo.')
    } else {
      setState({ status: 'ready', requestedAt: null })
      setConfirming(false)
      setConfirmation('')
    }
    setBusy(false)
  }

  const pendingSince = state.status === 'ready' ? state.requestedAt : null

  return (
    <section className="space-y-4 rounded-3xl border border-destructive/20 bg-destructive/5 p-6 backdrop-blur-md sm:rounded-[2.5rem] sm:p-10">
      <span className="ml-1 text-[10px] font-bold tracking-[0.3em] text-destructive uppercase">Eliminar cuenta</span>

      {state.status === 'loading' && <p className="text-xs text-muted-foreground">Cargando...</p>}
      {state.status === 'error' && <p className="text-xs text-muted-foreground">No se pudo cargar el estado de tu cuenta.</p>}

      {pendingSince ? (
        <div className="space-y-4 pt-2">
          <p className="text-sm font-semibold text-foreground">
            Tu cuenta se eliminará el {formatAccountDeletionDate(pendingSince)}.
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Hasta entonces puedes seguir usando Cesta++ y cancelar la eliminación cuando quieras.
          </p>
          <button
            type="button"
            onClick={handleCancel}
            disabled={busy}
            className="w-full rounded-2xl border border-border bg-muted/40 py-3.5 text-sm font-bold text-foreground transition-all hover:bg-muted/60 active:scale-95 disabled:cursor-wait disabled:opacity-60"
          >
            {busy ? 'Cancelando...' : 'Cancelar la eliminación'}
          </button>
        </div>
      ) : state.status === 'ready' ? (
        <div className="space-y-4 pt-2">
          <p className="text-xs leading-relaxed text-muted-foreground">
            Se cerrará tu sesión y, pasados {ACCOUNT_DELETION_DAYS} días, se borrarán tu cuenta, tus datos de acceso
            y tus listas. Las listas que tengas compartidas pasarán a otro miembro, y los productos y precios
            se conservarán sin ningún dato tuyo. Si vuelves a entrar antes, podrás cancelarlo.
          </p>

          {confirming ? (
            <div className="space-y-3">
              <label htmlFor="delete-account-confirmation" className="block text-xs font-semibold text-foreground">
                Escribe {CONFIRMATION_WORD} para confirmar
              </label>
              <input
                id="delete-account-confirmation"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                autoComplete="off"
                autoCapitalize="characters"
                className="w-full rounded-2xl border border-border bg-muted/20 px-5 py-3.5 text-sm font-medium text-foreground outline-none focus:border-destructive/50"
              />
              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={handleRequest}
                  disabled={busy || confirmation.trim().toUpperCase() !== CONFIRMATION_WORD}
                  className="flex-1 rounded-2xl bg-destructive py-3.5 text-sm font-bold text-destructive-foreground transition-all hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? 'Eliminando...' : 'Eliminar mi cuenta'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirming(false)
                    setConfirmation('')
                  }}
                  disabled={busy}
                  className="flex-1 rounded-2xl border border-border bg-muted/40 py-3.5 text-sm font-bold text-foreground transition-all hover:bg-muted/60 active:scale-95"
                >
                  Volver
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="w-full rounded-2xl border border-destructive/20 bg-destructive/10 py-3.5 text-sm font-bold text-destructive transition-all hover:bg-destructive hover:text-destructive-foreground active:scale-95"
            >
              Eliminar mi cuenta
            </button>
          )}
        </div>
      ) : null}

      {error && (
        <div className="rounded-xl border border-destructive/20 bg-destructive/10 px-4 py-2.5 text-xs font-medium text-destructive">
          {error}
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Detalles en la{' '}
        <Link href={PRIVACY_POLICY_PATH} className="font-semibold text-secondary hover:underline">
          Política de privacidad
        </Link>
        .
      </p>
    </section>
  )
}
