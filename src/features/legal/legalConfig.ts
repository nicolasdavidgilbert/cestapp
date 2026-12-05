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
export const TERMS_VERSION = '2026-12-05'

export const PRIVACY_POLICY_PATH = '/politica-de-privacidad'
export const COOKIE_POLICY_PATH = '/politica-de-cookies'
export const TERMS_PATH = '/terminos-de-uso'

/** Edad mínima para crear una cuenta sin consentimiento de los padres (art. 7 LOPDGDD). */
export const MINIMUM_AGE = 14

// Cesta++ es un proyecto personal sin ánimo de lucro (sin ingresos ni
// publicidad), así que basta con identificar al responsable y un correo de
// contacto (art. 13 RGPD). Si algún día hubiera actividad económica, la LSSI
// exigiría además NIF y dirección.
export const DATA_CONTROLLER = {
  name: 'Nicolás David Gilbert González',
  contactEmail: 'contacto@cestapp.nicogilbert.es',
} as const

/** Plazo máximo para borrar o anonimizar los datos tras pedir la baja. */
export const ACCOUNT_DELETION_DAYS = 30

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
