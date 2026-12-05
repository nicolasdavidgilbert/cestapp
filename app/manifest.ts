import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Cesta++ - Lista de la compra compartida',
    short_name: 'Cesta++',
    description: 'Lista de la compra gratis para compartir con tu familia en tiempo real y con historial de precios.',
    lang: 'es',
    dir: 'ltr',
    categories: ['shopping', 'lifestyle', 'productivity'],
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#fcfdfa',
    theme_color: '#2d7a44',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
