/**
 * Datos y versiones de los textos legales.
 *
 * PRIVACY_POLICY_VERSION se guarda junto al consentimiento de correos
 * (public.user_preferences) para poder demostrar qué texto había cuando el
 * usuario aceptó. Cámbiala (formato AAAA-MM-DD) cada vez que la política
 * cambie de forma relevante.
 */
export const PRIVACY_POLICY_VERSION = '2026-12-05'
export const COOKIE_POLICY_VERSION = '2026-12-05'

export const PRIVACY_POLICY_PATH = '/politica-de-privacidad'
export const COOKIE_POLICY_PATH = '/politica-de-cookies'

// TODO(propietario): sustituye los marcadores por los datos reales del
// responsable antes de publicar. La dirección no-reply no sirve para ejercer
// derechos: indica un buzón que alguien lea.
export const DATA_CONTROLLER = {
  name: '[NOMBRE DEL RESPONSABLE]',
  taxId: '[NIF]',
  address: '[DIRECCIÓN POSTAL]',
  contactEmail: '[CORREO DE CONTACTO PARA PRIVACIDAD]',
} as const

export const SERVICE_URL = 'https://cestapp.nicogilbert.es'

const legalDateFormatter = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

export function formatLegalDate(isoDate: string) {
  return legalDateFormatter.format(new Date(`${isoDate}T00:00:00Z`))
}
