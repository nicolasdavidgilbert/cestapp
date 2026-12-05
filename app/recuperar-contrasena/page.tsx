import type { Metadata } from 'next'
import { pageMetadata } from '@/src/features/seo/pageMetadata'

export const metadata: Metadata = {
  ...pageMetadata({
    title: 'Recuperar contraseña',
    description: 'Recibe un código por correo y elige una contraseña nueva para tu cuenta de Cesta++.',
    path: '/recuperar-contrasena',
  }),
  robots: { index: false, follow: true },
}

export { default } from '@/src/features/auth/containers/PasswordResetPageContainer'
