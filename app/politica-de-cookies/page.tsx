import type { Metadata } from 'next'
import { pageMetadata } from '@/src/features/seo/pageMetadata'
import Link from 'next/link'
import {
  LegalDocument,
  LegalTable,
  type LegalSectionEntry,
} from '@/src/features/legal/components/LegalDocument'
import { COOKIE_POLICY_VERSION, PRIVACY_POLICY_PATH } from '@/src/features/legal/legalConfig'

export const metadata: Metadata = pageMetadata({
  title: 'Política de cookies',
  description:
    'Cookies y almacenamiento local que usa Cesta++. Todos son técnicos y necesarios para el servicio: no usamos analítica ni publicidad.',
  path: '/politica-de-cookies',
})

const cookieRows = [
  [
    <code key="name">__Host-cestapp_access</code>,
    'Mantiene la sesión abierta: identifica tu cuenta ante el servidor y la base de datos.',
    'Propia, de sesión de usuario',
    'Hasta que caduca el acceso (aprox. 1 hora); se renueva mientras usas la app',
  ],
  [
    <code key="name">__Host-cestapp_refresh</code>,
    'Renueva la sesión sin pedirte la contraseña. No es accesible desde JavaScript (HttpOnly).',
    'Propia, de autenticación',
    '30 días o hasta que cierres sesión',
  ],
  [
    <code key="name">__Host-cestapp_oauth_verifier</code>,
    'Protege el inicio de sesión con Google frente a suplantaciones (PKCE).',
    'Propia, de seguridad',
    '10 minutos; se borra al terminar el inicio de sesión',
  ],
  [
    <code key="name">__Host-cestapp_oauth_redirect</code>,
    'Recuerda a qué página volver después de iniciar sesión con Google.',
    'Propia, técnica',
    '10 minutos; se borra al terminar el inicio de sesión',
  ],
]

const storageRows = [
  [
    <code key="name">cesta_theme_preference</code>,
    'Recuerda el tema claro u oscuro que eliges.',
    'Almacenamiento local (localStorage)',
    'Hasta que lo cambies o borres los datos del navegador',
  ],
  [
    <code key="name">dashboard_lists_cache_v1:&lt;id&gt;</code>,
    'Copia de tus listas para que el panel cargue al instante y se vea sin conexión.',
    'Almacenamiento local (localStorage)',
    'Se sustituye en cada carga con conexión y se borra al cerrar sesión',
  ],
  [
    <code key="name">products_cache_v1:&lt;id&gt;</code>,
    'Copia de tus productos para que la página cargue al instante y se vea sin conexión.',
    'Almacenamiento local (localStorage)',
    'Se sustituye en cada carga con conexión y se borra al cerrar sesión',
  ],
  [
    <code key="name">cesta_offline_v1:user</code>,
    'Datos básicos de tu cuenta (nombre, correo y preferencias, sin contraseñas ni claves de acceso) para abrir la app sin conexión.',
    'Almacenamiento local (localStorage)',
    'Hasta que cierres sesión',
  ],
  [
    <code key="name">cesta_offline_v1:&lt;id&gt;:…</code>,
    'Copia del contenido de tus listas y de los cambios hechos sin conexión que aún no se han enviado.',
    'Almacenamiento local (localStorage) e IndexedDB (cambios sin enviar)',
    'Los cambios, hasta que se envían; todo, hasta que cierres sesión',
  ],
  [
    <code key="name">cesta_was_offline</code>,
    'Recuerda que no hay conexión, para abrir la siguiente pantalla sin esperar. Sin datos personales.',
    'sessionStorage',
    'Hasta recuperar la conexión o cerrar la aplicación',
  ],
  [
    <code key="name">cesta-pages, cesta-files</code>,
    'Páginas y archivos de la propia app, sin datos personales, para que se abra sin conexión (service worker).',
    'Caché del navegador (Cache Storage)',
    'Se sustituyen con cada versión nueva',
  ],
  [
    <code key="name">oauth_code_verifier</code>,
    'Solo en la app de Android: protege el inicio de sesión con Google (PKCE).',
    'sessionStorage y localStorage',
    'Se borra al terminar el inicio de sesión',
  ],
  [
    <code key="name">oauth_redirect_path</code>,
    'Solo en la app de Android: página a la que volver tras iniciar sesión con Google.',
    'sessionStorage',
    'Se borra al terminar el inicio de sesión o al cerrar la app',
  ],
]

const sections: LegalSectionEntry[] = [
  {
    id: 'que-son',
    title: 'Qué son las cookies',
    content: (
      <p>
        Las cookies son pequeños archivos que una web guarda en tu navegador para recordar información
        entre una visita y otra. Tecnologías parecidas, como el almacenamiento local del navegador
        (localStorage y sessionStorage), cumplen la misma función y esta política las trata igual.
      </p>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies que usamos',
    content: (
      <>
        <p>
          Todas son <strong>propias</strong> (las crea cestapp.nicogilbert.es, no un tercero) y{' '}
          <strong>técnicas</strong>: sin ellas no se puede iniciar sesión ni usar tus listas. En la web
          llevan el prefijo <code>__Host-</code>, que impide que otro dominio las lea o las sobrescriba.
        </p>
        <LegalTable headers={['Nombre', 'Para qué sirve', 'Tipo', 'Duración']} rows={cookieRows} />
      </>
    ),
  },
  {
    id: 'almacenamiento-local',
    title: 'Almacenamiento local del navegador',
    content: (
      <>
        <p>
          Además de las cookies, la app guarda en tu dispositivo algunos datos para recordar tus
          preferencias, cargar más rápido y poder usar tus listas sin conexión. No se envían a ningún tercero.
        </p>
        <LegalTable headers={['Clave', 'Para qué sirve', 'Dónde', 'Duración']} rows={storageRows} />
        <p>
          En la app de Android, la sesión se guarda cifrada con el almacén de claves de Android, solo
          accesible para Cesta++. Si la sesión caduca, los cambios sin enviar se conservan en el dispositivo
          para enviarlos cuando vuelvas a entrar.
        </p>
      </>
    ),
  },
  {
    id: 'consentimiento',
    title: 'Por qué no te pedimos consentimiento',
    content: (
      <>
        <p>
          La ley (artículo 22.2 de la Ley 34/2002, LSSI) exige pedir tu consentimiento antes de usar cookies,
          salvo las estrictamente necesarias para prestar el servicio que solicitas o para transmitir la
          comunicación. Todas las que usamos son de ese tipo: mantener la sesión, proteger el inicio de
          sesión, recordar preferencias que eliges tú y agilizar la carga de tus propios datos. Por eso no
          mostramos un aviso de cookies.
        </p>
        <p>
          No usamos cookies ni herramientas de analítica, publicidad, redes sociales o seguimiento, ni
          propias ni de terceros. Si algún día las incorporamos, actualizaremos esta política y te
          pediremos permiso antes de activarlas.
        </p>
      </>
    ),
  },
  {
    id: 'terceros',
    title: 'Servicios de terceros',
    content: (
      <p>
        Si eliges «Continuar con Google», durante el inicio de sesión pasarás por las páginas de Google y
        de nuestro proveedor de autenticación (Supabase). Esas páginas pueden usar sus propias cookies,
        que se rigen por sus políticas. Cesta++ no carga contenido de Google en sus páginas: la tipografía
        se sirve desde nuestro propio dominio.
      </p>
    ),
  },
  {
    id: 'gestionar',
    title: 'Cómo borrarlas o bloquearlas',
    content: (
      <>
        <p>
          Al cerrar sesión eliminamos las cookies de sesión. También puedes borrar o bloquear las cookies y
          el almacenamiento local desde la configuración de tu navegador (normalmente en «Privacidad» o
          «Datos de sitios»). Ten en cuenta que, si las bloqueas, no podrás iniciar sesión en Cesta++.
        </p>
        <p>
          Para saber más sobre cómo tratamos tus datos, consulta la{' '}
          <Link href={PRIVACY_POLICY_PATH}>Política de privacidad</Link>.
        </p>
      </>
    ),
  },
]

export default function CookiePolicyPage() {
  return (
    <LegalDocument
      title="Política de cookies"
      updatedOn={COOKIE_POLICY_VERSION}
      intro={
        <p>
          Cesta++ solo usa cookies y almacenamiento local técnicos, imprescindibles para que puedas iniciar
          sesión y usar tus listas. No usamos cookies de analítica ni de publicidad, así que no necesitas
          aceptar nada para navegar.
        </p>
      }
      sections={sections}
    />
  )
}
