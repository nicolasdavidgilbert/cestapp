import type { Metadata } from 'next'
import { pageMetadata } from '@/src/features/seo/pageMetadata'
import Link from 'next/link'
import { LegalDocument, type LegalSectionEntry } from '@/src/features/legal/components/LegalDocument'
import {
  ACCOUNT_DELETION_DAYS,
  DATA_CONTROLLER,
  MINIMUM_AGE,
  PRIVACY_POLICY_PATH,
  SERVICE_URL,
  TERMS_VERSION,
} from '@/src/features/legal/legalConfig'

export const metadata: Metadata = pageMetadata({
  title: 'Términos de uso',
  description:
    'Condiciones para usar Cesta++, un proyecto personal, gratuito y sin ánimo de lucro.',
  path: '/terminos-de-uso',
})

const contact = <a href={`mailto:${DATA_CONTROLLER.contactEmail}`}>{DATA_CONTROLLER.contactEmail}</a>

const sections: LegalSectionEntry[] = [
  {
    id: 'que-es',
    title: 'Qué es Cesta++ y quién lo ofrece',
    content: (
      <>
        <p>
          Cesta++ es una aplicación para crear listas de la compra, compartirlas y guardar el historial de
          precios. Está disponible en {SERVICE_URL} y como app para Android.
        </p>
        <p>
          La ofrece {DATA_CONTROLLER.name} como proyecto personal y sin ánimo de lucro: es gratuita, no tiene
          publicidad y no obtiene ingresos. Puedes escribir a {contact} para cualquier duda.
        </p>
      </>
    ),
  },
  {
    id: 'aceptacion',
    title: 'Aceptación y edad mínima',
    content: (
      <>
        <p>
          Al crear una cuenta, con correo y contraseña o con Google, aceptas estos términos. Si no estás de
          acuerdo, no crees la cuenta.
        </p>
        <p>
          Necesitas tener al menos {MINIMUM_AGE} años. Si tienes menos, solo puedes usar Cesta++ con el
          consentimiento de tus padres o tutores, como explica la{' '}
          <Link href={PRIVACY_POLICY_PATH}>Política de privacidad</Link>.
        </p>
      </>
    ),
  },
  {
    id: 'cuenta',
    title: 'Tu cuenta',
    content: (
      <ul>
        <li>Usa datos verdaderos y un correo al que tengas acceso.</li>
        <li>
          Guarda tu contraseña en secreto. Eres responsable de lo que se haga con tu cuenta; si crees que
          alguien ha entrado sin permiso, cambia la contraseña y avísanos.
        </li>
        <li>La cuenta es personal: no la compartas ni la vendas.</li>
      </ul>
    ),
  },
  {
    id: 'uso-aceptable',
    title: 'Uso aceptable',
    content: (
      <>
        <p>Puedes usar Cesta++ para organizar tus compras y las de tu casa. No está permitido:</p>
        <ul>
          <li>Usarla para actividades ilegales o para molestar, engañar o suplantar a otras personas.</li>
          <li>Intentar acceder a cuentas o listas ajenas, o saltarte las medidas de seguridad.</li>
          <li>
            Sobrecargar el servicio, automatizar peticiones de forma abusiva o copiar sus datos de forma
            masiva.
          </li>
          <li>Publicar en listas compartidas contenido ofensivo, ilegal o que vulnere derechos de otros.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'listas-compartidas',
    title: 'Listas compartidas',
    content: (
      <p>
        Cuando compartes una lista, las personas invitadas ven y pueden cambiar su contenido, y ven tu nombre,
        tu correo y tu foto de perfil. Los enlaces de invitación dan acceso a quien los tenga: compártelos
        solo con quien quieras y revócalos si ya no los necesitas. Cada persona es responsable de lo que
        añade a una lista.
      </p>
    ),
  },
  {
    id: 'contenido',
    title: 'Tu contenido',
    content: (
      <>
        <p>
          Las listas y los productos que creas son tuyos. Nos permites guardarlos y mostrártelos a ti y a
          las personas con las que los compartes, solo para prestar el servicio.
        </p>
        <p>
          Si eliminas tu cuenta, los productos y el historial de precios se conservan de forma anónima, sin
          ningún dato tuyo, para mantener las estadísticas de precios. El resto se borra, como explica la{' '}
          <Link href={PRIVACY_POLICY_PATH}>Política de privacidad</Link>.
        </p>
      </>
    ),
  },
  {
    id: 'disponibilidad',
    title: 'Disponibilidad y precios',
    content: (
      <>
        <p>
          Cesta++ es un proyecto personal y se ofrece «tal cual». Intentamos que funcione bien, pero puede
          tener errores, interrupciones o cambios, y no garantizamos que esté siempre disponible.
        </p>
        <p>
          Los precios que guardas son orientativos: los introducen los propios usuarios y pueden no
          coincidir con los de la tienda.
        </p>
      </>
    ),
  },
  {
    id: 'responsabilidad',
    title: 'Responsabilidad',
    content: (
      <p>
        Al ser un servicio gratuito y sin ánimo de lucro, no respondemos de daños indirectos ni de pérdidas
        de datos debidas a fallos técnicos, salvo en los casos en que la ley no permita limitar esa
        responsabilidad, como el dolo o la negligencia grave. Nada de estos términos limita los derechos
        que te reconoce la normativa de consumidores.
      </p>
    ),
  },
  {
    id: 'baja',
    title: 'Baja, suspensión y cierre del servicio',
    content: (
      <ul>
        <li>
          Puedes eliminar tu cuenta cuando quieras desde Perfil → «Eliminar cuenta». Se borra a los{' '}
          {ACCOUNT_DELETION_DAYS} días y, hasta entonces, puedes cancelarlo.
        </li>
        <li>
          Podemos suspender o cerrar cuentas que incumplan estos términos, avisando antes salvo que el
          incumplimiento sea grave o ponga en riesgo a otros usuarios.
        </li>
        <li>
          Podemos dejar de ofrecer Cesta++. Si ocurre, te avisaremos por correo con al menos 30 días de
          antelación para que puedas guardar lo que necesites.
        </li>
      </ul>
    ),
  },
  {
    id: 'cambios',
    title: 'Cambios en estos términos',
    content: (
      <p>
        Si cambiamos estos términos publicaremos la nueva versión aquí, con su fecha. Si el cambio es
        importante te avisaremos por correo o en la app antes de que se aplique. Si no estás de acuerdo,
        puedes eliminar tu cuenta.
      </p>
    ),
  },
  {
    id: 'ley',
    title: 'Ley aplicable',
    content: (
      <p>
        Estos términos se rigen por la ley española. Si surge un conflicto, intentaremos resolverlo
        primero hablando contigo en {contact}. Si eres consumidor, podrás acudir a los tribunales de tu
        domicilio.
      </p>
    ),
  },
]

export default function TermsOfUsePage() {
  return (
    <LegalDocument
      title="Términos de uso"
      updatedOn={TERMS_VERSION}
      intro={
        <p>
          Estas son las condiciones para usar Cesta++. Están escritas para que se entiendan sin ser
          abogado. La forma en que tratamos tus datos está en la{' '}
          <Link href={PRIVACY_POLICY_PATH} className="font-semibold text-primary hover:underline">
            Política de privacidad
          </Link>
          .
        </p>
      }
      sections={sections}
    />
  )
}
