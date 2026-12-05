import type { MetadataRoute } from 'next'
import { SERVICE_URL } from '@/src/features/legal/legalConfig'

// Solo páginas públicas. El panel, los productos y las invitaciones requieren
// sesión o un token, así que no se listan (ver app/robots.ts).
const PUBLIC_PATHS: Array<{ path: string; priority: number }> = [
  { path: '/', priority: 1 },
  { path: '/descargas', priority: 0.8 },
  { path: '/sign-up', priority: 0.6 },
  { path: '/sign-in', priority: 0.5 },
  { path: '/politica-de-privacidad', priority: 0.3 },
  { path: '/politica-de-cookies', priority: 0.3 },
  { path: '/terminos-de-uso', priority: 0.3 },
]

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PATHS.map(({ path, priority }) => ({
    url: path === '/' ? SERVICE_URL : `${SERVICE_URL}${path}`,
    priority,
  }))
}
