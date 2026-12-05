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
    <header className="fixed top-0 z-50 w-full border-b border-border bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="group flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icon.svg"
            alt=""
            width={40}
            height={40}
            className="size-10 shadow-lg shadow-primary/20 rounded-xl"
          />
          <span className={`text-xl font-bold tracking-tight text-foreground transition-colors ${colors.hover}`}>
            Cesta<span className={colors.plus}>++</span>
          </span>
        </Link>

        <div className="flex items-center gap-4">
          <Link
            href="/descargas"
            className="hidden text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline"
          >
            App Android
          </Link>
          <Link
            href="/sign-in"
            className="px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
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
