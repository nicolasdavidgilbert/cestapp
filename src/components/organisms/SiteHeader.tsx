import Link from 'next/link'

type SiteHeaderProps = {
  /** Colour of the "++": yellow everywhere except /descargas. "Cesta" turns the other colour on hover. */
  accent?: 'secondary' | 'primary'
}

const accentClasses = {
  secondary: { plus: 'text-secondary', hover: 'group-hover:text-primary' },
  primary: { plus: 'text-primary', hover: 'group-hover:text-secondary' },
} as const

/** Public site header shared by the landing page and /descargas. */
export function SiteHeader({ accent = 'secondary' }: SiteHeaderProps) {
  const colors = accentClasses[accent]

  return (
    <header className="fixed top-0 z-50 w-full border-b border-border bg-background/80 backdrop-blur-xl pt-(--safe-top)">
      <div className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="group flex shrink-0 items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icon.svg"
            alt=""
            width={40}
            height={40}
            className="size-10 shadow-lg shadow-primary/20 rounded-xl"
          />
          <span className={`text-xl font-bold tracking-tight text-foreground transition-colors max-[359px]:hidden ${colors.hover}`}>
            Cesta<span className={colors.plus}>++</span>
          </span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-4">
          <Link
            href="/descargas"
            aria-label="Descargar la app de Android"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-primary/40 bg-primary/15 px-3 py-2 text-sm font-bold text-primary transition-all hover:bg-primary hover:text-primary-foreground active:scale-95 sm:px-4"
          >
            <svg
              aria-hidden="true"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-4"
            >
              <path d="M12 3v12m0 0-4.5-4.5M12 15l4.5-4.5M4.5 19.5h15" />
            </svg>
            <span className="sm:hidden">APK</span>
            <span className="hidden sm:inline">App Android</span>
          </Link>
          <Link
            href="/sign-in"
            className="px-2 py-2 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground sm:px-4"
          >
            Iniciar sesión
          </Link>
          <Link
            href="/sign-up"
            className="hidden items-center justify-center rounded-xl bg-muted/40 px-5 py-2.5 text-sm font-bold text-foreground ring-1 ring-border/10 transition-all hover:bg-muted/80 active:scale-95 sm:inline-flex"
          >
            Empezar gratis
          </Link>
        </div>
      </div>
    </header>
  )
}
