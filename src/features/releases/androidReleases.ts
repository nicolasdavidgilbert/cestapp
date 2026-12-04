/**
 * Public history of the Android APK builds shown on /descargas.
 *
 * To publish a new version:
 * 1. Bump versionCode/versionName in android/app/build.gradle and build with `pnpm apk:release`.
 * 2. Tag the commit (`android-vX.Y`) and create a GitHub release with the APK attached.
 * 3. Add an entry at the top of this list (status 'current') and move the previous one to
 *    'supported' (still works) or 'unsupported' (can no longer sign in).
 */

export type AndroidReleaseStatus = 'current' | 'supported' | 'unsupported'

export type AndroidRelease = {
  versionName: string
  versionCode: number
  /** ISO date (YYYY-MM-DD) of the build that is (or was) distributed. */
  releasedOn: string
  status: AndroidReleaseStatus
  /** Why an unsupported version stopped working. */
  statusNote?: string
  server: string
  changes: string[]
  download?: {
    url: string
    fileName: string
    sizeBytes: number
    sha256: string
  }
}

export const MIN_ANDROID_VERSION = 'Android 7.0 (API 24)'

export const androidReleases: AndroidRelease[] = [
  {
    versionName: '1.2',
    versionCode: 3,
    releasedOn: '2026-12-04',
    status: 'current',
    server: 'cestapp.nicogilbert.es',
    changes: [
      'Conecta con el nuevo servidor de Cesta++ en cestapp.nicogilbert.es.',
      'Nuevo backend: hay que iniciar sesión una vez, con el mismo correo y contraseña o con Google. Tus listas y productos se conservan.',
      'Registro con código de verificación enviado desde no-reply@cestapp.nicogilbert.es.',
      'Se instala encima de cualquier versión anterior sin perder datos.',
    ],
    download: {
      url: 'https://github.com/nicolasdavidgilbert/cestapp/releases/download/android-v1.2/cesta-1.2.apk',
      fileName: 'cesta-1.2.apk',
      sizeBytes: 3_243_650,
      sha256: '67a0c883e7dc2a3d9252242b302bb4751ae2887f15d3c098421ebd8d64f9a457',
    },
  },
  {
    versionName: '1.1',
    versionCode: 2,
    releasedOn: '2026-12-04',
    status: 'unsupported',
    statusNote: 'Apuntaba a un servidor provisional que ya no admite el inicio de sesión. Instala la 1.2.',
    server: 'cestapp-kappa.vercel.app',
    changes: [
      'Primera versión sobre el nuevo backend (Supabase) alojado en Vercel.',
      'Versión de prueba interna; no llegó a distribuirse.',
    ],
  },
  {
    versionName: '1.0',
    versionCode: 1,
    releasedOn: '2026-08-15',
    status: 'unsupported',
    statusNote: 'Conectaba con el servidor antiguo, que se ha retirado. Instala la 1.2: conserva tus listas.',
    server: 'cestapp.insforge.site',
    changes: [
      'Primera versión de Cesta++ para Android.',
      'Listas de la compra, catálogo de productos e historial de precios.',
      'Compartir listas por correo o enlace, con cambios en tiempo real.',
      'Inicio de sesión con correo y contraseña o con Google; sesión cifrada en el dispositivo.',
      'Icono propio de la app.',
    ],
  },
]
