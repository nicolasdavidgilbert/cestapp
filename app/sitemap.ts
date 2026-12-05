import type { MetadataRoute } from 'next'
import {
  COOKIE_POLICY_VERSION,
  PRIVACY_POLICY_VERSION,
  SERVICE_URL,
  TERMS_VERSION,
} from '@/src/features/legal/legalConfig'
import { androidReleases } from '@/src/features/releases/androidReleases'

// Solo páginas públicas e indexables. El panel, los productos y las invitaciones
// requieren sesión o un token (ver app/robots.ts); /sign-in lleva noindex.
// lastModified solo donde hay una fecha real de cambio.
const latestRelease = androidReleases.find((release) => release.status === 'current')?.releasedOn

const PUBLIC_PAGES: Array<{ path: string; priority: number; lastModified?: string }> = [
  { path: '/', priority: 1 },
  { path: '/descargas', priority: 0.8, lastModified: latestRelease },
  { path: '/sign-up', priority: 0.6 },
  { path: '/politica-de-privacidad', priority: 0.3, lastModified: PRIVACY_POLICY_VERSION },
  { path: '/politica-de-cookies', priority: 0.3, lastModified: COOKIE_POLICY_VERSION },
  { path: '/terminos-de-uso', priority: 0.3, lastModified: TERMS_VERSION },
]

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PAGES.map(({ path, priority, lastModified }) => ({
    url: path === '/' ? SERVICE_URL : `${SERVICE_URL}${path}`,
    priority,
    ...(lastModified ? { lastModified } : {}),
  }))
}
