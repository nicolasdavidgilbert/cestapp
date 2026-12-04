export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!

const isProduction = process.env.NODE_ENV === 'production'
const cookiePrefix = isProduction ? '__Host-' : ''

// The refresh cookie outlives the access token; Supabase rotates the refresh
// token on every renewal, so an idle browser keeps its session for this long.
export const REFRESH_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30

export const AUTH_COOKIE_SETTINGS = {
  names: {
    accessToken: `${cookiePrefix}cestapp_access`,
    refreshToken: `${cookiePrefix}cestapp_refresh`,
  },
  options: {
    // Readable by the browser so the data client can send it as a bearer token.
    accessToken: {
      httpOnly: false,
      secure: isProduction,
      sameSite: 'lax' as const,
      path: '/',
    },
    refreshToken: {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax' as const,
      path: '/',
    },
  },
}

export const SUPABASE_AUTHORIZE_PATH = '/auth/v1/authorize'
