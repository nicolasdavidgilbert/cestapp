'use client'

import type { AuthLayoutProps } from '@/src/features/auth/types'
import Link from 'next/link'
import { InteractiveListDemo } from './InteractiveListDemo'
import { MeshBackground } from './MeshBackground'

export function AuthLayout({ children, title, subtitle, marketing }: AuthLayoutProps) {
  return (
    <main className="relative min-h-safe-screen selection:bg-secondary/30">
      <MeshBackground />
      
      <div className="mx-auto flex min-h-safe-screen w-full max-w-7xl flex-col items-center justify-center px-4 py-6">
        {/* Logo/Branding */}
        <Link href="/" className="group mb-6 flex items-center gap-3 transition-transform hover:scale-105 active:scale-95">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icon.svg"
            alt=""
            width={48}
            height={48}
            className="size-12 rounded-2xl shadow-lg shadow-primary/20"
          />
          <span className="text-2xl font-bold tracking-tight text-foreground transition-colors group-hover:text-primary">
            Cesta<span className="text-secondary">++</span>
          </span>
        </Link>

        <div className="grid w-full max-w-5xl gap-8 lg:grid-cols-12 lg:items-center">
          {/* Main Card */}
          <section className="lg:col-span-6 xl:col-span-5">
            <div className="bg-muted backdrop-blur-2xl border border-border shadow-2xl rounded-[2.5rem] p-7 sm:p-8">
              <div className="mb-6">
                <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl bg-clip-text text-transparent bg-linear-to-br from-foreground via-foreground/90 to-foreground/60">
                  {title}
                </h1>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {subtitle}
                </p>
              </div>
              
              {children}
            </div>
          </section>

          {/* Marketing/Preview Section */}
          <section className="hidden lg:col-span-6 lg:block xl:col-start-8 xl:col-span-5">
            {marketing ? (
              marketing
            ) : (
              <div className="space-y-8">
                <div className="space-y-4">
                  <span className="inline-flex rounded-full bg-secondary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-secondary ring-1 ring-secondary/20">
                    Proxima generación
                  </span>
                  <h2 className="text-4xl font-bold leading-[1.1] text-foreground bg-clip-text text-transparent bg-linear-to-br from-foreground via-foreground/90 to-foreground/60">
                    Tu compra, <br />
                    mas inteligente que nunca.
                  </h2>
                  <p className="max-w-md text-lg leading-relaxed text-muted-foreground">
                    Únete a miles de personas que ahorran tiempo y dinero cada semana con nuestras listas inteligentes.
                  </p>
                </div>

                <div className="relative max-w-md">
                  <div className="absolute inset-0 animate-pulse rounded-full bg-secondary/20 blur-[100px]" />
                  <InteractiveListDemo variant="compact" />
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  )
}
