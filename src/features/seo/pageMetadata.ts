import type { Metadata } from 'next'

export const SITE_NAME = 'Cesta++'

export const OG_IMAGE_ALT = 'Cesta++, lista de la compra compartida y control de precios'

export const HOME_TITLE = 'Cesta++ - Lista de la compra compartida y control de precios'
export const HOME_DESCRIPTION =
  'Lista de la compra gratis para compartir con tu familia en tiempo real. Guarda el historial de precios, ahorra cada semana y úsala en la web o en Android.'

type PageMetadataInput = {
  /** Título sin el sufijo " - Cesta++"; se omite en la portada. */
  title?: string
  description: string
  /** Ruta pública de la página, por ejemplo "/descargas". */
  path: string
}

/**
 * Metadatos de una página pública: título, descripción, URL canónica y
 * Open Graph propios. Las rutas se resuelven con `metadataBase` (app/layout.tsx).
 */
export function pageMetadata({ title, description, path }: PageMetadataInput): Metadata {
  const fullTitle = title ? `${title} - ${SITE_NAME}` : HOME_TITLE

  return {
    title: { absolute: fullTitle },
    description,
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      locale: 'es_ES',
      siteName: SITE_NAME,
      url: path,
      title: fullTitle,
      description,
      // Al definir openGraph en la página se pierde la imagen de app/opengraph-image.tsx.
      images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: OG_IMAGE_ALT }],
    },
  }
}
