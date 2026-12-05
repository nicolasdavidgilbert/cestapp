import 'server-only'

type ParsedInput<T> =
  | { ok: true; value: T }
  | { ok: false; error: string }

function textField(body: Record<string, unknown>, name: string, trim = false) {
  const value = typeof body[name] === 'string' ? body[name] : ''
  return trim ? value.trim() : value
}

export function parseSignInInput(body: Record<string, unknown>): ParsedInput<{
  email: string
  password: string
}> {
  const email = textField(body, 'email', true)
  const password = textField(body, 'password')
  return !email || email.length > 320 || !password || password.length > 1024
    ? { ok: false, error: 'Correo y contraseña no son válidos.' }
    : { ok: true, value: { email, password } }
}

export function parseSignUpInput(body: Record<string, unknown>): ParsedInput<{
  email: string
  password: string
  name: string
  updateEmailsOptIn: boolean
}> {
  const email = textField(body, 'email', true)
  const password = textField(body, 'password')
  const name = textField(body, 'name', true)
  // Opt-in only: anything other than an explicit `true` means "not subscribed".
  // Older clients (e.g. APKs without the checkbox) omit the field.
  const rawOptIn = body.updateEmailsOptIn
  if (rawOptIn !== undefined && typeof rawOptIn !== 'boolean') {
    return { ok: false, error: 'La preferencia de correos no es válida.' }
  }
  return (
    !email || email.length > 320 ||
    !password || password.length > 1024 ||
    !name || name.length > 120
  )
    ? { ok: false, error: 'Nombre, correo y contraseña no son válidos.' }
    : { ok: true, value: { email, password, name, updateEmailsOptIn: rawOptIn === true } }
}

export function parseVerifyEmailInput(body: Record<string, unknown>): ParsedInput<{
  email: string
  code: string
}> {
  const email = textField(body, 'email', true)
  const code = textField(body, 'code', true)
  return !email || email.length > 320 || !/^\d{6,10}$/.test(code)
    ? { ok: false, error: 'Correo y código de verificación (6 a 10 cifras) son obligatorios.' }
    : { ok: true, value: { email, code } }
}

/** Same minimum as the Supabase Auth setting; checked first so a short password does not burn the code. */
export const MIN_PASSWORD_LENGTH = 6

export function parsePasswordResetRequestInput(body: Record<string, unknown>): ParsedInput<{
  email: string
}> {
  const email = textField(body, 'email', true)
  return !email || email.length > 320 || !email.includes('@')
    ? { ok: false, error: 'Escribe un correo válido.' }
    : { ok: true, value: { email } }
}

export function parsePasswordResetConfirmInput(body: Record<string, unknown>): ParsedInput<{
  email: string
  code: string
  password: string
}> {
  const email = textField(body, 'email', true)
  const code = textField(body, 'code', true)
  const password = textField(body, 'password')
  if (!email || email.length > 320 || !/^\d{6,10}$/.test(code)) {
    return { ok: false, error: 'Correo y código (6 a 10 cifras) son obligatorios.' }
  }
  if (password.length < MIN_PASSWORD_LENGTH || password.length > 1024) {
    return { ok: false, error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.` }
  }
  return { ok: true, value: { email, code, password } }
}

export function parseRefreshInput(body: Record<string, unknown>): ParsedInput<{
  refreshToken: string
}> {
  const refreshToken = textField(body, 'refreshToken')
  return !refreshToken || refreshToken.length > 8192
    ? { ok: false, error: 'No hay una sesión renovable.' }
    : { ok: true, value: { refreshToken } }
}

export function parseOAuthExchangeInput(body: Record<string, unknown>): ParsedInput<{
  code: string
  codeVerifier: string
}> {
  const code = textField(body, 'code', true)
  const codeVerifier = textField(body, 'codeVerifier', true)
  return !code || code.length > 4096 || !codeVerifier || codeVerifier.length > 256
    ? { ok: false, error: 'El código OAuth o el verificador PKCE no son válidos.' }
    : { ok: true, value: { code, codeVerifier } }
}
