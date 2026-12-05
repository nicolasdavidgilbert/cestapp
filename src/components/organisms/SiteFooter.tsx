import Link from 'next/link'
import { COOKIE_POLICY_PATH, DATA_CONTROLLER, PRIVACY_POLICY_PATH, TERMS_PATH } from '@/src/features/legal/legalConfig'

const footerLinks = [
  { href: '/descargas', label: 'Descargar app Android' },
  { href: PRIVACY_POLICY_PATH, label: 'Privacidad' },
  { href: COOKIE_POLICY_PATH, label: 'Cookies' },
  { href: TERMS_PATH, label: 'Términos' },
  { href: `mailto:${DATA_CONTROLLER.contactEmail}`, label: 'Contacto' },
] as const

/** Public site footer shared by the landing page, /descargas and the legal pages. */
export function SiteFooter() {
  return (
    <footer className="border-t border-border py-12">
      <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-6 px-4 sm:flex-row sm:px-6">
        <p className="text-xs text-muted-foreground">
          © 2026 Cesta++. Todos los derechos reservados.
        </p>
        <nav aria-label="Enlaces legales y de la app">
          <ul className="flex flex-wrap justify-center gap-x-8 gap-y-3 text-xs font-medium text-muted-foreground">
            {footerLinks.map((link) => (
              <li key={link.label}>
                {link.href.startsWith('mailto:') ? (
                  <a href={link.href} className="transition-colors hover:text-foreground">
                    {link.label}
                  </a>
                ) : (
                  <Link href={link.href} className="transition-colors hover:text-foreground">
                    {link.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  )
}
