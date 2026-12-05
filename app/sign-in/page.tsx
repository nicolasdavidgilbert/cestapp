import type { Metadata } from 'next'
import { pageMetadata } from '@/src/features/seo/pageMetadata'

export const metadata: Metadata = {
  ...pageMetadata({
    title: 'Iniciar sesión',
    description: 'Entra en tu cuenta de Cesta++ para ver, editar y compartir tus listas de la compra.',
    path: '/sign-in',
  }),
  // Página de acceso sin contenido propio: que no compita con la portada.
  robots: { index: false, follow: true },
}

export { default } from '@/src/features/auth/containers/SignInPageContainer'
