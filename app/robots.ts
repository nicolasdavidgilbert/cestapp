import type { MetadataRoute } from 'next'
import { SERVICE_URL } from '@/src/features/legal/legalConfig'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Zonas privadas: requieren sesión o un enlace de invitación con token.
      disallow: ['/dashboard', '/products', '/invite/'],
    },
    sitemap: `${SERVICE_URL}/sitemap.xml`,
  }
}
