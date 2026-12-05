'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useUser } from '@/src/store/UserContext'
import { AuthLayout } from '@/src/features/auth/components/AuthLayout'
import { AuthFeedback, AuthSubmitButton } from '@/src/features/auth/components/AuthFeedback'
import { AuthFieldIcon } from '@/src/features/auth/components/AuthIcons'
import { PremiumInput } from '@/src/features/auth/components/PremiumInput'
import {
  confirmPasswordResetWeb,
  requestPasswordResetWeb,
} from '@/src/features/auth/services/webAuthService'

const MIN_CODE_LENGTH = 6
const MAX_CODE_LENGTH = 10
// Same minimum as the Supabase Auth setting (see src/services/authInput.ts).
const MIN_PASSWORD_LENGTH = 6

type Step = 'email' | 'code'

export default function PasswordResetPage() {
  const router = useRouter()
  const { signIn } = useUser()
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [passwordRepeat, setPasswordRepeat] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleRequest(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setInfo('')
    setLoading(true)
    const result = await requestPasswordResetWeb(email.trim())
    setLoading(false)
    if (!result.data) {
      setError(result.error ?? 'No se pudo enviar el código.')
      return
    }
    setCode('')
    setStep('code')
  }

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setInfo('')
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`)
      return
    }
    if (password !== passwordRepeat) {
      setError('Las contraseñas no coinciden.')
      return
    }

    setLoading(true)
    const result = await confirmPasswordResetWeb(email.trim(), code, password)
    if (!result.data) {
      setError(result.error ?? 'No se pudo cambiar la contraseña.')
      setLoading(false)
      return
    }

    setInfo('Contraseña cambiada. Entrando…')
    const signInResult = await signIn(email.trim(), password)
    if (signInResult.error) {
      // The password is changed even if this automatic sign-in fails.
      router.replace('/sign-in')
      return
    }
    router.replace('/dashboard')
  }

  return (
    <AuthLayout
      title={step === 'email' ? 'Recupera tu contraseña' : 'Elige una contraseña nueva'}
      subtitle={
        step === 'email'
          ? 'Te enviaremos un código a tu correo para que puedas poner una contraseña nueva.'
          : 'Escribe el código que te hemos enviado y tu nueva contraseña.'
      }
    >
      <div className="space-y-5">
        <div className="space-y-3">
          <AuthFeedback message={info} tone="success" />
          <AuthFeedback message={error} animated />
        </div>

        {step === 'email' ? (
          <form onSubmit={handleRequest} className="space-y-5">
            <PremiumInput
              label="Correo Electrónico"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nombre@ejemplo.com"
              required
              autoComplete="email"
              icon={<AuthFieldIcon type="email" />}
            />
            <AuthSubmitButton loading={loading} idleLabel="Enviar código" loadingLabel="Enviando..." />
          </form>
        ) : (
          <form onSubmit={handleConfirm} className="space-y-5">
            <div className="rounded-2xl border border-border bg-muted/20 p-4 text-center">
              <p className="text-sm text-muted-foreground">
                Si hay una cuenta con <strong className="text-foreground">{email.trim()}</strong>, te hemos
                enviado un código. Revisa también la carpeta de spam.
              </p>
            </div>

            <div className="space-y-2">
              <label htmlFor="reset-code" className="block text-center text-xs font-bold uppercase tracking-widest text-muted-foreground">
                Código
              </label>
              <input
                id="reset-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, MAX_CODE_LENGTH))}
                className={`w-full ${code.length > MIN_CODE_LENGTH ? 'tracking-[0.3em]' : 'tracking-[1em]'} rounded-2xl border border-border bg-muted/20 px-4 py-5 text-center font-mono text-3xl font-bold text-foreground outline-none transition-all placeholder:text-muted-foreground/30 focus:border-secondary focus:bg-muted/40 focus:ring-4 focus:ring-secondary/10`}
                maxLength={MAX_CODE_LENGTH}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                required
              />
            </div>

            <PremiumInput
              label="Nueva contraseña"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres`}
              required
              minLength={MIN_PASSWORD_LENGTH}
              autoComplete="new-password"
              icon={<AuthFieldIcon type="password" />}
            />
            <PremiumInput
              label="Repite la contraseña"
              type="password"
              value={passwordRepeat}
              onChange={(e) => setPasswordRepeat(e.target.value)}
              placeholder="••••••••"
              required
              minLength={MIN_PASSWORD_LENGTH}
              autoComplete="new-password"
              icon={<AuthFieldIcon type="password" />}
            />

            <AuthSubmitButton
              loading={loading}
              idleLabel="Cambiar contraseña"
              loadingLabel="Cambiando..."
              disabled={code.length < MIN_CODE_LENGTH}
              solid
            />

            <button
              type="button"
              onClick={() => {
                setStep('email')
                setError('')
                setInfo('')
              }}
              className="w-full text-center text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              ← No me ha llegado: pedir otro código
            </button>
          </form>
        )}

        <p className="text-center text-sm text-muted-foreground">
          ¿Ya la recuerdas?{' '}
          <Link href="/sign-in" className="font-bold text-secondary transition-all hover:opacity-80">
            Inicia sesión
          </Link>
        </p>
      </div>
    </AuthLayout>
  )
}
