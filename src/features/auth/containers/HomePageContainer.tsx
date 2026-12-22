'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { SiteFooter } from '@/src/components/organisms/SiteFooter'
import { SiteHeader } from '@/src/components/organisms/SiteHeader'
import { MeshBackground } from '@/src/features/auth/components/MeshBackground'
import { InteractiveListDemo } from '@/src/features/auth/components/InteractiveListDemo'
import type { CapacitorWindow, IOSStandaloneNavigator } from '@/src/features/auth/types'

const benefits = [
  {
    title: 'Sincronización en vivo',
    description: 'Comparte listas con tu familia y observa los cambios en tiempo real sin mensajes duplicados.',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
        <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
      </svg>
    )
  },
  {
    title: 'Control de precios',
    description: 'Guarda históricos para detectar subidas y elegir siempre el mejor momento para comprar.',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125V18.75c0 .754-.726 1.294-1.453 1.096A60.07 60.07 0 013 18.75V10.5m18 8.25V18.75m-1.5-13.5a1.5 1.5 0 00-3 0V12m-6-4.5a1.5 1.5 0 113 0V12M9 12h12M9 12v3m0-3h1.5" />
      </svg>
    )
  },
  {
    title: 'Modo Supermercado',
    description: 'Interfaz rápida diseñada para usarse con una mano mientras recorres los pasillos.',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
        <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3" />
      </svg>
    )
  },
]

// Preguntas frecuentes: contenido visible para quien llega desde un buscador.
// Mantener alineado con lo que la app hace de verdad.
const faqs: Array<{ question: string; answer: React.ReactNode }> = [
  {
    question: '¿Cesta++ es gratis?',
    answer: (
      <>
        Sí. Cesta++ es un proyecto personal sin ánimo de lucro: es gratis, no tiene publicidad y no vende
        tus datos.
      </>
    ),
  },
  {
    question: '¿Cómo comparto una lista de la compra con mi familia?',
    answer: (
      <>
        Dentro de una lista puedes invitar a otra persona por su correo o crear un enlace de invitación que
        caduca cuando tú eliges. Todos los que comparten la lista ven los cambios al momento, sin recargar.
      </>
    ),
  },
  {
    question: '¿Para qué sirve el historial de precios?',
    answer: (
      <>
        Cada vez que apuntas el precio de un producto, Cesta++ lo guarda con su fecha. Así ves cuánto ha
        subido o bajado con el tiempo y decides mejor cuándo y dónde comprar.
      </>
    ),
  },
  {
    question: '¿Hay app para Android?',
    answer: (
      <>
        Sí. Puedes instalarla gratis desde la página de{' '}
        <Link href="/descargas" className="font-semibold text-secondary hover:underline">descargas</Link>.
        Usa la misma cuenta que la web, así que tus listas están en los dos sitios.
      </>
    ),
  },
  {
    question: '¿Puedo usarla en iPhone o en el ordenador?',
    answer: (
      <>
        Sí, desde el navegador, sin instalar nada. En el móvil puedes añadirla a la pantalla de inicio para
        abrirla como una app más.
      </>
    ),
  },
  {
    question: '¿Dónde se guardan mis datos?',
    answer: (
      <>
        En servidores de la Unión Europea. Puedes borrar tu cuenta cuando quieras desde tu perfil. Más
        detalles en la{' '}
        <Link href="/politica-de-privacidad" className="font-semibold text-secondary hover:underline">política de privacidad</Link>.
      </>
    ),
  },
]

const workflowSteps = [
  'Crea tu lista semanal en segundos.',
  'Añade productos con prioridad y notas.',
  'Sincroniza con familia o pareja al instante.',
  'Consulta cómo cambia el precio de cada producto.',
]


export default function HomePage() {
  const router = useRouter()

  useEffect(() => {
    const isStandaloneDisplayMode =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches

    const isIOSStandalone =
      'standalone' in window.navigator &&
      Boolean((window.navigator as IOSStandaloneNavigator).standalone)

    const capacitor = (window as CapacitorWindow).Capacitor

    const isCapacitor = Boolean(capacitor?.isNativePlatform?.() ?? capacitor)
    const isAppEnvironment = isStandaloneDisplayMode || isIOSStandalone || isCapacitor

    if (isAppEnvironment) {
      router.replace('/dashboard')
    }
  }, [router])

  return (
    <div className="relative min-h-safe-screen text-foreground selection:bg-secondary/30 selection:text-secondary-foreground">
      <MeshBackground />
      
      {/* Header / Nav */}
      <SiteHeader />

      <main className="mx-auto w-full max-w-7xl px-4 sm:px-6 pt-32 pb-24">
        {/* Hero Section: split screen, the headline leads and the demo sits on the side */}
        <section className="grid items-center gap-16 lg:min-h-[calc(100svh-8rem)] lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-12 lg:pb-16">
          <div className="space-y-10">
            <div className="space-y-6">
              <span className="inline-flex rounded-full bg-secondary/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-secondary ring-1 ring-secondary/20">
                Gratis · Web y Android
              </span>
              <h1 className="bg-linear-to-br from-foreground via-foreground/90 to-foreground/60 bg-clip-text text-6xl font-bold leading-[0.95] tracking-tighter text-transparent sm:text-7xl xl:text-8xl">
                <span className="block">Tu lista</span>{' '}
                <span className="block">de la compra,</span>{' '}
                <span className="mt-2 block text-secondary drop-shadow-[0_0_40px_rgba(250,204,21,0.25)]">sin estrés.</span>
              </h1>
              <p className="max-w-xl text-lg leading-relaxed text-muted-foreground sm:text-xl">
                Cesta++ centraliza tus listas, sincroniza a tu familia en tiempo real y guarda histórico de precios para ayudarte a ahorrar cada semana.
              </p>
            </div>

            <div className="flex flex-col gap-4 sm:flex-row">
              <Link
                href="/sign-up"
                className="group relative inline-flex items-center justify-center overflow-hidden rounded-2xl bg-linear-to-br from-secondary to-secondary/80 px-10 py-4 text-base font-bold text-secondary-foreground shadow-xl shadow-secondary/20 transition-all hover:scale-[1.02] active:scale-95 sm:text-lg"
              >
                <span className="absolute inset-0 bg-foreground/10 opacity-0 transition-opacity group-hover:opacity-100" />
                Empieza gratis ahora
              </Link>
              <a
                href="#demo"
                className="inline-flex items-center justify-center rounded-2xl border border-border bg-muted/40 px-10 py-4 text-base font-bold text-foreground backdrop-blur-sm transition-all hover:bg-muted/60 active:scale-95 sm:text-lg"
              >
                Ver demostración
              </a>
            </div>
          </div>

          {/* Interactive demo, smaller so the headline leads */}
          <div id="demo" className="relative mx-auto w-full max-w-md scroll-mt-28 lg:mr-0">
            <div aria-hidden="true" className="absolute inset-0 animate-pulse rounded-full bg-secondary/10 blur-[120px]" />
            <InteractiveListDemo />
          </div>
        </section>

        {/* Benefits Section */}
        <section className="py-24 space-y-16">
          <div className="text-center space-y-4">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl bg-clip-text text-transparent bg-linear-to-br from-foreground via-foreground/90 to-foreground/60">
              Mucho más que una lista.
            </h2>
            <p className="mx-auto max-w-2xl text-muted-foreground">
              Diseñado para simplificar tu rutina diaria y ayudarte a tomar mejores decisiones financieras sin esfuerzo.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {benefits.map((benefit) => (
              <article key={benefit.title} className="group relative rounded-4xl border border-border bg-muted/20 p-8 backdrop-blur-sm transition-all hover:bg-muted/40 hover:-translate-y-1">
                <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary/10 text-secondary ring-1 ring-secondary/20 group-hover:scale-110 transition-transform">
                  {benefit.icon}
                </div>
                <h3 className="mb-3 text-xl font-bold text-foreground">{benefit.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{benefit.description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Workflow Section */}
        <section className="relative overflow-hidden rounded-[3rem] border border-border bg-muted/10 p-8 sm:p-12 lg:p-16">
          <div className="absolute inset-0 bg-linear-to-br from-secondary/5 to-transparent opacity-50" />
          <div className="relative grid gap-12 lg:grid-cols-2 lg:items-center">
            <div className="space-y-6">
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-secondary">
                Cómo funciona
              </span>
              <h2 className="text-4xl font-bold leading-tight text-foreground">
                Menos caos en la compra, <br/>
                más control en tu bolsillo.
              </h2>
              <p className="max-w-lg text-muted-foreground">
                Pasa de la improvisación al control total en solo cuatro pasos. Cesta++ guarda tus productos y sus precios para simplificar cada visita al supermercado.
              </p>
              <div className="pt-4">
                <Link href="/sign-up" className="text-secondary font-bold hover:underline">
                  Empieza ahora mismo →
                </Link>
              </div>
            </div>

            <div className="space-y-3">
              {workflowSteps.map((step, index) => (
                <div key={step} className="flex items-center gap-4 rounded-2xl border border-border bg-muted/20 p-5 backdrop-blur-md">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary/20 text-sm font-bold text-secondary">
                    {index + 1}
                  </span>
                  <p className="text-sm font-medium text-foreground">{step}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section aria-labelledby="faq-title" className="mx-auto max-w-3xl space-y-8 pt-24">
          <h2 id="faq-title" className="text-center text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Preguntas frecuentes
          </h2>
          <div className="space-y-3">
            {faqs.map((faq) => (
              <details key={faq.question} className="group rounded-2xl border border-border bg-muted/20 p-5 backdrop-blur-sm open:bg-muted/30">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-foreground">
                  <h3 className="text-base sm:text-lg">{faq.question}</h3>
                  <span aria-hidden="true" className="text-secondary transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
