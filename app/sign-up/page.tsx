import type { Metadata } from 'next'
import { pageMetadata } from '@/src/features/seo/pageMetadata'

export const metadata: Metadata = pageMetadata({
  title: 'Crear cuenta gratis',
  description: 'Regístrate gratis en Cesta++ y empieza a compartir tus listas de la compra con tu familia en tiempo real.',
  path: '/sign-up',
})

export { default } from '@/src/features/auth/containers/SignUpPageContainer'
