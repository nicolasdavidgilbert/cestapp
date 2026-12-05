'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useUser } from '@/src/store/UserContext'
import { AuthLayout } from '@/src/features/auth/components/AuthLayout'
import { AuthFeedback, AuthSubmitButton } from '@/src/features/auth/components/AuthFeedback'
import { AuthFieldIcon } from '@/src/features/auth/components/AuthIcons'
import { PremiumInput } from '@/src/features/auth/components/PremiumInput'
import { ShoppingListPreview } from '@/src/features/auth/components/ShoppingListPreview'
import { sanitizeRedirectPath } from '@/src/features/auth/services/redirectService'
import { COOKIE_POLICY_PATH, MINIMUM_AGE, PRIVACY_POLICY_PATH, TERMS_PATH } from '@/src/features/legal/legalConfig'

// Supabase lets the email OTP length be configured between 6 and 10 digits.
const MIN_CODE_LENGTH = 6
const MAX_CODE_LENGTH = 10

const onboardingHighlights = [
  { title: 'Registro rápido', description: 'Empieza en menos de 1 minuto desde móvil.' },
  { title: 'Listas compartidas', description: 'Coordina compras con familia y pareja en tiempo real.' },
  { title: 'Historial de precios', description: 'Compra con mejor criterio cada semana.' },
]

const previewChecklist = [
  { label: 'Leche', quantity: '2 ud', done: true },
  { label: 'Pan', quantity: '1 ud', done: true },
  { label: 'Tomate', quantity: '4 ud', done: false },
  { label: 'Pasta', quantity: '2 paq', done: false },
]

export default function SignUpPage() {
  const router = useRouter()
  const { signUp, verifyEmail } = useUser()
  const initialSearchParams =
    typeof window === 'undefined' ? null : new URLSearchParams(window.location.search)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  // Opt-in: unchecked by default (RGPD art. 7, LSSI art. 21).
  const [updateEmailsOptIn, setUpdateEmailsOptIn] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showVerification, setShowVerification] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [redirectPath] = useState<string>(() => sanitizeRedirectPath(initialSearchParams?.get('redirect')))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const result = await signUp(email, password, name, { updateEmailsOptIn })
    if (result.error) {
      setError(result.error)
      setLoading(false)
    } else if (result.requireVerification) {
      setShowVerification(true)
      setLoading(false)
    } else {
      router.push(redirectPath)
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const result = await verifyEmail(email, code)
    if (result.error) {
      setError(result.error)
      setLoading(false)
    } else {
      setSuccessMessage('Email verificado. Redirigiendo...')
      router.push(redirectPath)
    }
  }

  const marketingElement = (
    <div className="space-y-8">
      <div className="space-y-4">
        <span className="inline-flex rounded-full bg-secondary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-secondary ring-1 ring-secondary/20">
          Experiencia de compra
        </span>
        <h2 className="text-4xl font-bold leading-[1.1] text-foreground bg-clip-text text-transparent bg-linear-to-br from-foreground via-foreground/90 to-foreground/60">
          Organiza tu hogar <br />
          en segundos.
        </h2>
        <p className="max-w-md text-lg leading-relaxed text-muted-foreground">
          Cesta++ está diseñada para el día a día: crea listas, comparte y ahorra tiempo.
        </p>
      </div>

      <ShoppingListPreview items={previewChecklist} variant="compact" animated />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {onboardingHighlights.map((h) => (
          <div key={h.title} className="rounded-2xl border border-border bg-muted/20 p-4 backdrop-blur-sm">
            <h3 className="text-xs font-bold text-foreground uppercase tracking-wider mb-1">{h.title}</h3>
            <p className="text-[10px] leading-relaxed text-muted-foreground">{h.description}</p>
          </div>
        ))}
      </div>
    </div>
  )

  return (
    <AuthLayout
      title={showVerification ? 'Verifica tu cuenta' : 'Crear Cuenta'}
      subtitle={
        showVerification 
          ? 'Introduce el código que enviamos a tu correo.' 
          : 'Únete hoy y empieza a gestionar tus compras como un profesional.'
      }
      marketing={marketingElement}
    >
      <div className="space-y-6">
        {/* Messages */}
        <div className="space-y-3">
          <AuthFeedback message={error} animated />
          <AuthFeedback message={successMessage} tone="success" />
        </div>

        {!showVerification ? (
          <form onSubmit={handleSubmit} className="space-y-5">
            <PremiumInput
              label="Nombre completo"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Tu nombre"
              required
              autoComplete="name"
              icon={<AuthFieldIcon type="user" />}
            />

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

            <PremiumInput
              label="Contraseña"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              autoComplete="new-password"
              icon={<AuthFieldIcon type="password" />}
            />

            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border bg-muted/20 p-4 text-sm text-muted-foreground transition-colors hover:bg-muted/40">
              <input
                type="checkbox"
                name="updateEmailsOptIn"
                checked={updateEmailsOptIn}
                onChange={(e) => setUpdateEmailsOptIn(e.target.checked)}
                className="mt-0.5 size-4 shrink-0 accent-secondary"
              />
              <span>
                Quiero recibir correos con novedades de Cesta++. Es opcional y puedes darte de baja cuando
                quieras desde tu perfil.
              </span>
            </label>

            <AuthSubmitButton loading={loading} idleLabel="Crear Cuenta" loadingLabel="Creando cuenta..." />

            <p className="text-xs leading-relaxed text-muted-foreground">
              Al crear la cuenta aceptas los{' '}
              <Link href={TERMS_PATH} className="font-semibold text-secondary hover:underline">
                Términos de uso
              </Link>{' '}
              y confirmas que tienes al menos {MINIMUM_AGE} años. El responsable de Cesta++ tratará tu nombre
              y tu correo para prestarte el servicio. No los cedemos a terceros salvo a los proveedores técnicos que lo hacen posible.
              Puedes ejercer tus derechos de acceso, rectificación, supresión y demás como se indica en la{' '}
              <Link href={PRIVACY_POLICY_PATH} className="font-semibold text-secondary hover:underline">
                Política de privacidad
              </Link>{' '}
              y consultar la{' '}
              <Link href={COOKIE_POLICY_PATH} className="font-semibold text-secondary hover:underline">
                Política de cookies
              </Link>
              .
            </p>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="space-y-6">
            <div className="rounded-2xl border border-border bg-muted/20 p-4 text-center">
              <p className="text-sm text-muted-foreground">
                Hemos enviado un código a <br />
                <strong className="text-foreground">{email}</strong>
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground text-center block">
                Código de verificación
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, MAX_CODE_LENGTH))}
                className={`w-full ${code.length > MIN_CODE_LENGTH ? 'tracking-[0.3em]' : 'tracking-[1em]'} text-center font-mono text-3xl font-bold rounded-2xl border border-border bg-muted/20 px-4 py-5 text-foreground outline-none transition-all placeholder:text-muted-foreground/30 focus:border-secondary focus:bg-muted/40 focus:ring-4 focus:ring-secondary/10`}
                maxLength={MAX_CODE_LENGTH}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                required
              />
            </div>

            <AuthSubmitButton
              loading={loading}
              idleLabel="Verificar Cuenta"
              loadingLabel="Verificando..."
              disabled={code.length < MIN_CODE_LENGTH}
              solid
            />
            
            <button 
              type="button"
              onClick={() => setShowVerification(false)}
              className="w-full text-center text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              ← Volver al registro
            </button>
          </form>
        )}

        {!showVerification && (
          <p className="text-center text-sm text-muted-foreground">
            ¿Ya tienes una cuenta?{' '}
            <Link
              href={redirectPath === '/dashboard' ? '/sign-in' : `/sign-in?redirect=${encodeURIComponent(redirectPath)}`}
              className="font-bold text-secondary hover:opacity-80 transition-all"
            >
              Inicia sesión
            </Link>
          </p>
        )}
      </div>
    </AuthLayout>
  )
}
