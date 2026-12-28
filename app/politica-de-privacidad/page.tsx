import type { Metadata } from 'next'
import { pageMetadata } from '@/src/features/seo/pageMetadata'
import Link from 'next/link'
import { ControllerValue } from '@/src/features/legal/components/ControllerValue'
import {
  LegalDocument,
  LegalTable,
  type LegalSectionEntry,
} from '@/src/features/legal/components/LegalDocument'
import {
  ACCOUNT_DELETION_DAYS,
  COOKIE_POLICY_PATH,
  DATA_CONTROLLER,
  PRIVACY_POLICY_VERSION,
  SERVICE_URL,
  TERMS_PATH,
} from '@/src/features/legal/legalConfig'

export const metadata: Metadata = pageMetadata({
  title: 'Política de privacidad',
  description:
    'Qué datos personales trata Cesta++, para qué, con qué base legal, durante cuánto tiempo y cómo ejercer tus derechos.',
  path: '/politica-de-privacidad',
})

const contact = <a href={`mailto:${DATA_CONTROLLER.contactEmail}`}>{DATA_CONTROLLER.contactEmail}</a>

const summaryRows = [
  [
    'Responsable',
    <>
      <ControllerValue value={DATA_CONTROLLER.name} />, titular de Cesta++, un proyecto personal sin ánimo de lucro.
      Contacto: {contact}.
    </>,
  ],
  [
    'Finalidades',
    'Darte acceso a tu cuenta y a tus listas de la compra, compartirlas con quien elijas, proteger el servicio frente a abusos y, solo si lo aceptas, enviarte correos con novedades de la app.',
  ],
  [
    'Legitimación',
    <>
      Ejecución del contrato (los <Link href={TERMS_PATH}>Términos de uso</Link> que aceptas al crear la
      cuenta), interés legítimo en la seguridad del servicio y tu consentimiento para los correos de
      novedades.
    </>,
  ],
  [
    'Destinatarios',
    'No vendemos ni cedemos tus datos. Los tratan, por cuenta nuestra, proveedores técnicos (Supabase, Vercel, Resend y, si inicias sesión con Google, Google). Las personas con las que compartes una lista ven tu nombre, tu correo y los productos que añades a ella, con su descripción y su precio.',
  ],
  [
    'Derechos',
    'Acceso, rectificación, supresión, oposición, limitación del tratamiento, portabilidad y retirada del consentimiento. Puedes reclamar ante la Agencia Española de Protección de Datos.',
  ],
  ['Más información', 'En las secciones siguientes de esta página.'],
]

const purposeRows = [
  [
    'Crear y mantener tu cuenta, iniciar sesión y mostrarte tus listas y productos',
    'Datos de cuenta, contenido que creas, preferencias',
    'Ejecución del contrato (art. 6.1.b RGPD)',
  ],
  [
    'Sugerirte los productos que sueles comprar y cuándo te toca reponerlos',
    'Registro de actividad: qué productos tuyos se marcan como comprados y cuándo',
    'Ejecución del contrato (art. 6.1.b RGPD)',
  ],
  [
    'Compartir listas con otras personas e invitarlas mediante enlace',
    'Nombre, correo y foto de perfil, listas compartidas',
    'Ejecución del contrato (art. 6.1.b RGPD)',
  ],
  [
    'Verificar tu correo y enviarte mensajes de servicio (códigos de verificación, avisos de seguridad o cambios importantes en las condiciones)',
    'Correo electrónico',
    'Ejecución del contrato (art. 6.1.b RGPD)',
  ],
  [
    'Proteger el servicio: limitar intentos de acceso, detectar abusos y resolver incidencias',
    'Dirección IP (seudonimizada), correo usado en el intento, registros técnicos y de actividad',
    'Interés legítimo en la seguridad de la plataforma y de las cuentas (art. 6.1.f RGPD)',
  ],
  [
    'Enviarte correos con novedades y mejoras de la app',
    'Nombre, correo y registro de tu consentimiento',
    'Tu consentimiento (art. 6.1.a RGPD y art. 21 LSSI), que puedes retirar cuando quieras',
  ],
  [
    'Atender tus solicitudes de derechos y cumplir obligaciones legales',
    'Los datos necesarios en cada caso',
    'Obligación legal (art. 6.1.c RGPD)',
  ],
]

const processorRows = [
  [
    'Supabase, Inc.',
    'Base de datos, autenticación (contraseñas, sesiones, inicio de sesión con Google) y sincronización en tiempo real',
    'Servidores en la Unión Europea',
  ],
  [
    'Vercel, Inc.',
    'Alojamiento de la web y ejecución del servidor de la aplicación',
    'El servidor de la aplicación se ejecuta en Fráncfort (UE). Su red de distribución es global y puede tratar datos técnicos (IP, registros) fuera del EEE',
  ],
  [
    'Resend',
    'Envío de correos: códigos de verificación, avisos cuando alguien te añade a una lista y, si los aceptas, correos de novedades',
    'Envío desde la región de la Unión Europea',
  ],
  [
    'Google LLC / Google Ireland Ltd.',
    'Inicio de sesión con Google, solo si eliges esta opción',
    'Google trata los datos de tu cuenta de Google según su propia política',
  ],
]

const rightsList = [
  ['Acceso', 'saber si tratamos datos tuyos y obtener una copia.'],
  ['Rectificación', 'corregir datos inexactos. El nombre puedes cambiarlo tú desde tu perfil.'],
  ['Supresión', 'borrar tu cuenta y tus datos. Puedes hacerlo tú mismo desde Perfil → «Eliminar cuenta».'],
  ['Oposición', 'oponerte a tratamientos basados en interés legítimo.'],
  ['Limitación', 'pedir que conservemos tus datos sin usarlos mientras se resuelve una reclamación.'],
  ['Portabilidad', 'recibir tus listas y productos en un formato estructurado y de uso común.'],
  [
    'Retirar el consentimiento',
    'dejar de recibir correos de novedades en cualquier momento, sin que afecte a lo enviado antes.',
  ],
] as const

const sections: LegalSectionEntry[] = [
  {
    id: 'responsable',
    title: 'Quién es el responsable',
    content: (
      <>
        <p>
          El responsable del tratamiento de tus datos en Cesta++ ({SERVICE_URL} y la app para Android) es:
        </p>
        <ul>
          <li>Titular: <ControllerValue value={DATA_CONTROLLER.name} /></li>
          <li>Correo de contacto: {contact}</li>
        </ul>
        <p>
          Cesta++ es un proyecto personal y sin ánimo de lucro: es gratuito, no tiene publicidad, no
          obtiene ingresos y no vende ni cede tus datos a nadie.
        </p>
        <p>
          Cesta++ no ha designado un delegado de protección de datos porque no está obligada a ello.
          Para cualquier cuestión sobre privacidad escribe al correo indicado.
        </p>
      </>
    ),
  },
  {
    id: 'datos',
    title: 'Qué datos tratamos',
    content: (
      <>
        <p>Solo tratamos los datos necesarios para que la app funcione:</p>
        <ul>
          <li>
            <strong>Datos de cuenta:</strong> nombre, correo electrónico y contraseña. La contraseña se
            guarda cifrada con un algoritmo de resumen (hash): nadie, ni siquiera nosotros, puede leerla.
          </li>
          <li>
            <strong>Si entras con Google:</strong> nombre, correo, foto de perfil y el identificador que
            Google asigna a tu cuenta. No recibimos tu contraseña de Google ni accedemos a otros datos de
            tu cuenta de Google.
          </li>
          <li>
            <strong>Contenido que creas:</strong> listas, productos, cantidades, precios e historial de
            precios.
          </li>
          <li>
            <strong>Datos de compartición:</strong> con quién compartes cada lista y los enlaces de
            invitación que generas.
          </li>
          <li>
            <strong>Preferencias:</strong> tema claro u oscuro y tu decisión sobre los correos de
            novedades, con la fecha en que la tomaste y la versión de esta política vigente en ese momento.
          </li>
          <li>
            <strong>Registro de actividad:</strong> qué cambios se hacen en las listas y productos (por
            ejemplo, quién añadió un producto y cuándo), para mostrar el historial,
            sugerirte los productos que sueles comprar y resolver incidencias.
          </li>
          <li>
            <strong>Datos técnicos:</strong> dirección IP, tipo de navegador o dispositivo y fecha de cada
            petición, que aparecen en los registros de los servidores. Para frenar ataques de fuerza bruta
            guardamos además una huella cifrada (HMAC) de la IP y del correo usados al iniciar sesión o
            registrarse, no el dato en claro.
          </li>
        </ul>
        <p>
          No pedimos datos especialmente protegidos, no usamos herramientas de analítica ni publicidad y no
          elaboramos perfiles ni tomamos decisiones automatizadas que te afecten.
        </p>
      </>
    ),
  },
  {
    id: 'finalidades',
    title: 'Para qué los usamos y con qué base legal',
    content: (
      <LegalTable headers={['Finalidad', 'Datos', 'Base legal']} rows={purposeRows} />
    ),
  },
  {
    id: 'correos-novedades',
    title: 'Correos con novedades de la app',
    content: (
      <>
        <p>
          Solo te enviaremos correos sobre novedades, mejoras o nuevas funciones de Cesta++ si lo aceptas
          de forma expresa. Es voluntario y no afecta al uso de la app.
        </p>
        <ul>
          <li>
            Al registrarte verás una casilla para aceptarlos. Está <strong>desmarcada</strong> por defecto.
          </li>
          <li>
            Si te registras con Google, o si ya tenías cuenta antes de que existiera esta opción,{' '}
            <strong>no estás suscrito</strong> hasta que lo actives tú.
          </li>
          <li>
            Puedes activarlos o desactivarlos cuando quieras desde{' '}
            <Link href="/dashboard/profile">Perfil</Link>, en «Comunicaciones». Cada correo de novedades
            incluirá también un enlace para darte de baja.
          </li>
          <li>
            Para poder demostrar tu decisión guardamos si aceptas o no, la fecha y hora, desde dónde lo
            hiciste (registro o perfil) y la versión de esta política vigente en ese momento, así como el
            historial de cambios.
          </li>
        </ul>
        <p>
          Los mensajes necesarios para el servicio (por ejemplo, el código para verificar tu correo o un
          aviso de seguridad) no son publicidad y se envían aunque no aceptes los correos de novedades.
        </p>
      </>
    ),
  },
  {
    id: 'destinatarios',
    title: 'Con quién compartimos tus datos',
    content: (
      <>
        <p>
          No vendemos ni alquilamos tus datos y no los cedemos a terceros para sus propios fines, salvo
          obligación legal (por ejemplo, un requerimiento judicial). Para prestar el servicio usamos estos
          proveedores, que actúan como <strong>encargados del tratamiento</strong>: solo pueden usar los
          datos siguiendo nuestras instrucciones y con contratos que incluyen las garantías del artículo
          28 del RGPD.
        </p>
        <LegalTable headers={['Proveedor', 'Para qué', 'Ubicación']} rows={processorRows} />
        <p>
          Además, cuando compartes una lista, las personas que la comparten contigo pueden ver tu nombre,
          tu correo y tu foto de perfil, y los cambios que haces en esa lista.
        </p>
      </>
    ),
  },
  {
    id: 'transferencias',
    title: 'Transferencias internacionales',
    content: (
      <>
        <p>
          La base de datos está alojada en la Unión Europea. Algunos proveedores son empresas con sede en
          Estados Unidos y pueden acceder a datos desde allí, por ejemplo para soporte técnico o para servir
          la web desde su red global. En esos casos la transferencia se ampara en el Marco de Privacidad de
          Datos UE-EE. UU., cuando el proveedor está adherido, o en las cláusulas contractuales tipo
          aprobadas por la Comisión Europea.
        </p>
        <p>
          Puedes pedirnos más información sobre estas garantías en {contact}.
        </p>
      </>
    ),
  },
  {
    id: 'conservacion',
    title: 'Cuánto tiempo conservamos tus datos',
    content: (
      <ul>
        <li>
          <strong>Cuenta, listas, productos y actividad:</strong> mientras tengas la cuenta. Puedes
          eliminarla tú mismo desde Perfil → «Eliminar cuenta»: se cierra la sesión y, a los{' '}
          {ACCOUNT_DELETION_DAYS} días, se borra de forma automática y definitiva. Hasta entonces puedes
          cancelarlo volviendo a entrar. Al borrarla:
          <ul>
            <li>Eliminamos tu cuenta, tus datos de acceso, tus preferencias y tus listas.</li>
            <li>
              Las listas que tenías compartidas pasan a la persona que se unió primero, y dejas de tener
              acceso a las listas de otros.
            </li>
            <li>
              Los productos y el historial de precios se conservan anonimizados, sin autor ni descripción,
              para mantener las estadísticas de precios. Ya no se pueden relacionar contigo.
            </li>
            <li>Del registro de actividad quitamos tus identificadores y cualquier dato que te mencione.</li>
          </ul>
        </li>
        <li>
          <strong>Consentimiento de correos y su historial:</strong> mientras tengas la cuenta, para poder
          acreditar que lo diste o lo retiraste. Se borra con la cuenta.
        </li>
        <li>
          <strong>Registros de seguridad y limitación de intentos:</strong> el tiempo imprescindible para
          proteger el servicio; los bloqueos temporales caducan solos en minutos u horas.
        </li>
        <li>
          <strong>Registros técnicos de los proveedores:</strong> durante los plazos que fijan Vercel y
          Supabase, normalmente días o pocas semanas.
        </li>
        <li>
          <strong>Copias de seguridad:</strong> las copias automáticas de la base de datos pueden contener
          tus datos durante unos días más, hasta que se renuevan.
        </li>
        <li>
          Cuando la ley lo exija, conservaremos bloqueados los datos necesarios durante los plazos de
          prescripción de las posibles responsabilidades.
        </li>
      </ul>
    ),
  },
  {
    id: 'derechos',
    title: 'Tus derechos y cómo ejercerlos',
    content: (
      <>
        <p>En cualquier momento puedes ejercer los siguientes derechos sobre tus datos:</p>
        <ul>
          {rightsList.map(([right, description]) => (
            <li key={right}>
              <strong>{right}:</strong> {description}
            </li>
          ))}
        </ul>
        <p>
          La supresión puedes hacerla tú mismo desde tu perfil. Para los demás derechos escribe a {contact}
          desde el correo de tu cuenta, indicando qué derecho quieres ejercer. Si no podemos comprobar que eres el titular de la cuenta, podremos pedirte información
          adicional. Responderemos en el plazo de un mes, ampliable en dos meses más en casos complejos (te
          avisaremos si es así). Ejercer tus derechos es gratuito.
        </p>
        <p>
          Si consideras que no hemos atendido bien tu solicitud o que el tratamiento infringe la normativa,
          puedes presentar una reclamación ante la Agencia Española de Protección de Datos (
          <a href="https://www.aepd.es" target="_blank" rel="noopener noreferrer">www.aepd.es</a>
          , C/ Jorge Juan 6, 28001 Madrid). Te agradeceremos que antes nos escribas para intentar
          resolverlo.
        </p>
      </>
    ),
  },
  {
    id: 'seguridad',
    title: 'Cómo protegemos tus datos',
    content: (
      <>
        <p>Aplicamos medidas técnicas y organizativas adecuadas al riesgo, entre ellas:</p>
        <ul>
          <li>Conexiones cifradas (HTTPS) en la web, en la app y con los proveedores.</li>
          <li>Contraseñas guardadas solo como hash y limitación de intentos de acceso.</li>
          <li>
            Sesiones gestionadas por el servidor con cookies protegidas; en Android, la sesión se guarda
            cifrada con el almacén de claves del sistema.
          </li>
          <li>
            Reglas de seguridad en la base de datos para que cada persona solo pueda ver y modificar sus
            propios datos y las listas compartidas con ella.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'menores',
    title: 'Menores de edad',
    content: (
      <p>
        Cesta++ no está dirigida a menores de 14 años. Si tienes menos de 14 años, necesitas el
        consentimiento de tus padres o tutores para crear una cuenta. Si detectamos una cuenta de un menor
        de 14 años sin ese consentimiento, la eliminaremos.
      </p>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies y almacenamiento en tu dispositivo',
    content: (
      <p>
        Usamos únicamente cookies y almacenamiento local necesarios para que la app funcione (mantener la
        sesión, proteger el inicio de sesión y recordar tus preferencias). No usamos cookies de analítica ni
        de publicidad. Tienes el detalle en la <Link href={COOKIE_POLICY_PATH}>Política de cookies</Link>.
      </p>
    ),
  },
  {
    id: 'cambios',
    title: 'Cambios en esta política',
    content: (
      <p>
        Si cambiamos esta política de forma relevante, actualizaremos la fecha de esta página y te
        avisaremos dentro de la app o por correo antes de que el cambio se aplique. Si el cambio afecta a
        algo que hayas consentido, te pediremos de nuevo tu consentimiento. Versión vigente:{' '}
        {PRIVACY_POLICY_VERSION}.
      </p>
    ),
  },
]

export default function PrivacyPolicyPage() {
  return (
    <LegalDocument
      title="Política de privacidad"
      updatedOn={PRIVACY_POLICY_VERSION}
      intro={
        <p>
          En Cesta++ queremos que sepas en todo momento qué hacemos con tus datos. Esta página explica,
          en lenguaje claro, qué información tratamos cuando usas la web o la app para Android, para qué,
          con qué base legal, con quién la compartimos y cómo puedes controlarla, conforme al Reglamento
          General de Protección de Datos (RGPD) y a la Ley Orgánica 3/2018 (LOPDGDD).
        </p>
      }
      summary={
        <LegalTable
          caption="Información básica sobre protección de datos"
          headers={['Epígrafe', 'Resumen']}
          rows={summaryRows}
        />
      }
      sections={sections}
    />
  )
}
