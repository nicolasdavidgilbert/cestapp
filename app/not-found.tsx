import type { Metadata } from 'next'
import Link from 'next/link'
import { SiteFooter } from '@/src/components/organisms/SiteFooter'
import { SiteHeader } from '@/src/components/organisms/SiteHeader'

export const metadata: Metadata = {
  // Next.js ya añade noindex a las respuestas 404.
  title: { absolute: 'Página no encontrada - Cesta++' },
}

export default function NotFound() {
  return (
    <div className="relative min-h-safe-screen text-foreground">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6 px-4 pt-40 pb-24 text-center sm:px-6">
        <p className="text-sm font-semibold uppercase tracking-wider text-secondary">Error 404</p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Esta página no existe</h1>
        <p className="text-lg text-muted-foreground">
          Puede que el enlace esté mal escrito o que la página se haya movido.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link
            href="/"
            className="rounded-2xl bg-secondary px-8 py-3 font-bold text-secondary-foreground transition-transform hover:scale-[1.02]"
          >
            Ir al inicio
          </Link>
          <Link
            href="/descargas"
            className="rounded-2xl border border-border bg-muted/40 px-8 py-3 font-bold text-foreground transition-colors hover:bg-muted/60"
          >
            Descargar la app
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
