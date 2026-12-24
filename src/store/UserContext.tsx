'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import {
  establishSupabaseSession,
  getCurrentAccessToken,
  refreshSupabaseClientSession,
  replaceSupabaseClient,
} from '@/src/services/supabase'
import { updateUserProfile } from '@/src/services/supabaseAuthCore'
import type { RefreshResult, SignUpOptions, ThemePreference, User, UserContextType, UserProviderProps } from '@/src/types/auth'
import type { NativeSessionResult } from '@/src/features/auth/types'
import {
  SESSION_REFRESH_INTERVAL_MS,
  isAuthSessionError,
  isProtectedPath,
  redirectToLogin,
} from '@/src/features/auth/services/tokenStorage'
import { isNativeCapacitorApp } from '@/src/features/auth/services/oauthService'
import {
  canUseSecureNativeSession,
  clearNativeSecureSession,
  exchangeOAuthCodeNative,
  migrateLegacyNativeSession,
  refreshNativeSessionSecurely,
  signInNative,
  signOutNative,
  signUpNative,
  verifyEmailNative,
} from '@/src/features/auth/services/nativeSessionService'
import {
  refreshSessionWeb,
  signInWeb,
  signOutWeb,
  signUpWeb,
  updateProfileWeb,
  verifyEmailWeb,
  type WebAuthSession,
  type WebRefreshSession,
} from '@/src/features/auth/services/webAuthService'
import { clearOfflineData, forgetOfflineUser, readOfflineUser, removeSignedOutData, saveOfflineUser } from '@/src/features/offline/services/offlineStorage'
import { cancelListDownloads } from '@/src/features/offline/services/listDownloads'
import { wasOfflineOnLastPage } from '@/src/features/offline/services/connectivity'
import { enqueueItemChange, localTheme } from '@/src/features/offline/services/syncEngine'
import { useOfflineSync } from '@/src/features/offline/hooks/useOfflineSync'
import { SyncStatusPill } from '@/src/features/offline/components/SyncStatusPill'
import { THEME_PREFERENCE_STORAGE_KEY, applyThemePreference, resolveThemePreference } from '@/src/features/auth/services/themePreference'

// How long to wait for the session before opening with the saved user.
const SESSION_WAIT_MS = 800
// How long to wait for what a sign-out left to do.
const SIGNED_OUT_WAIT_MS = 1000

const UserContext = createContext<UserContextType | null>(null)

// APKs built before the NativeSession plugin talked to InsForge directly.
// They cannot hold a Supabase session safely and must be updated.
const OUTDATED_NATIVE_APP_ERROR = 'Actualiza Cesta++ desde la tienda para iniciar sesión.'

function isOutdatedNativeApp() {
  return isNativeCapacitorApp() && !canUseSecureNativeSession()
}

function getNativeErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) return error.message
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message
  }
  return fallback
}

function SessionUnavailable({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="flex min-h-safe-screen items-center justify-center px-6">
      <section className="w-full max-w-md rounded-3xl border border-border bg-background/90 p-8 text-center shadow-2xl backdrop-blur-xl">
        <h1 className="text-xl font-bold text-foreground">No podemos comprobar tu sesión</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Tu sesión sigue guardada. Comprueba la conexión y vuelve a intentarlo.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 inline-flex w-full items-center justify-center rounded-2xl bg-secondary px-4 py-3 text-sm font-bold text-secondary-foreground transition-transform active:scale-95"
        >
          Reintentar
        </button>
      </section>
    </main>
  )
}

export function UserProvider({ children }: UserProviderProps) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [sessionUnavailable, setSessionUnavailable] = useState(false)
  const redirectedAfterRefreshFailureRef = useRef(false)
  const refreshPromiseRef = useRef<Promise<RefreshResult> | null>(null)

  const normalizeUser = useCallback((raw: unknown): User => {
    const userData = raw as User
    const profileName = userData.profile?.name
    const theme = localTheme(userData.id)
    return {
      ...userData,
      // Chosen on this device and not in the account yet.
      ...(theme ? { profile: { ...userData.profile, theme } } : {}),
      name: typeof profileName === 'string' && profileName.trim() ? profileName.trim() : userData.name,
    }
  }, [])

  const applyWebSession = useCallback((session: WebAuthSession) => {
    if (!establishSupabaseSession()) return false

    setUser(normalizeUser(session.user))
    setSessionUnavailable(false)
    return true
  }, [normalizeUser])

  const applyRefreshedWebSession = useCallback((session: WebRefreshSession) => {
    refreshSupabaseClientSession(session.accessToken)
    setUser(normalizeUser(session.user))
    setSessionUnavailable(false)
  }, [normalizeUser])

  const applySecureNativeSession = useCallback((session: NativeSessionResult, refreshed = false) => {
    if (refreshed) refreshSupabaseClientSession(session.accessToken)
    else establishSupabaseSession(session.accessToken)

    setUser(normalizeUser(session.user))
    setSessionUnavailable(false)
  }, [normalizeUser])

  const handleRefreshFailure = useCallback(async () => {
    if (isNativeCapacitorApp() && canUseSecureNativeSession()) {
      await clearNativeSecureSession().catch(() => undefined)
    }
    replaceSupabaseClient()

    forgetOfflineUser()
    setUser(null)
    setSessionUnavailable(false)

    if (typeof window !== 'undefined' && isProtectedPath(window.location.pathname) && !redirectedAfterRefreshFailureRef.current) {
      redirectedAfterRefreshFailureRef.current = true
      redirectToLogin()
    }
  }, [])

  const refreshSecureNativeSession = useCallback(async (): Promise<RefreshResult> => {
    try {
      const session = await refreshNativeSessionSecurely()
      if (!session.accessToken || !session.user) {
        await handleRefreshFailure()
        return { ok: false, reason: 'auth' }
      }

      applySecureNativeSession(session, true)
      return { ok: true }
    } catch (error) {
      if (isAuthSessionError(error)) {
        await handleRefreshFailure()
        return { ok: false, reason: 'auth' }
      }
      setSessionUnavailable(true)
      return { ok: false, reason: 'transient' }
    }
  }, [applySecureNativeSession, handleRefreshFailure])

  const refreshWebSession = useCallback(async (): Promise<RefreshResult> => {
    const result = await refreshSessionWeb()
    if (result.data?.user && result.data.accessToken) {
      applyRefreshedWebSession(result.data)
      return { ok: true }
    }
    if (result.status === 401 || result.status === 403) {
      await handleRefreshFailure()
      return { ok: false, reason: 'auth' }
    }
    setSessionUnavailable(true)
    return { ok: false, reason: 'transient' }
  }, [applyRefreshedWebSession, handleRefreshFailure])

  const refreshSession = useCallback((): Promise<RefreshResult> => {
    if (refreshPromiseRef.current) return refreshPromiseRef.current

    const operation = (
      isOutdatedNativeApp()
        ? Promise.resolve<RefreshResult>({ ok: false, reason: 'auth' })
        : isNativeCapacitorApp()
          ? refreshSecureNativeSession()
          : refreshWebSession()
    ).finally(() => {
      refreshPromiseRef.current = null
    })

    refreshPromiseRef.current = operation
    return operation
  }, [refreshSecureNativeSession, refreshWebSession])

  // With no connection, or a very slow one, the app opens with the last user and
  // the data saved on the device; the session check goes on in the background.
  const openWithSavedUser = useCallback(() => {
    const savedUser = readOfflineUser()
    if (!savedUser || isOutdatedNativeApp()) return
    setUser((current) => current ?? normalizeUser(savedUser))
    setLoading(false)
  }, [normalizeUser])

  const checkUser = useCallback(async () => {
    redirectedAfterRefreshFailureRef.current = false

    if (isOutdatedNativeApp()) {
      setUser(null)
      setLoading(false)
      return
    }

    if (isNativeCapacitorApp()) {
      try {
        await migrateLegacyNativeSession()
      } catch {
        // A failed migration is followed by a normal secure-session check.
      }
    }

    const result = await refreshSession()
    if (!result.ok && result.reason === 'transient') openWithSavedUser()
    setLoading(false)
  }, [openWithSavedUser, refreshSession])

  useEffect(() => {
    let timer: number | undefined
    let stopped = false
    // The saved user counts only if they did not sign out. Never waits long for the answer.
    const cleaned = Promise.race([removeSignedOutData(), new Promise((resolve) => window.setTimeout(resolve, SIGNED_OUT_WAIT_MS))])
    void cleaned.catch(() => undefined).then(() => {
      if (stopped) return
      void checkUser()
      timer = window.setTimeout(openWithSavedUser, wasOfflineOnLastPage() ? 0 : SESSION_WAIT_MS)
    })
    return () => {
      stopped = true
      window.clearTimeout(timer)
    }
  }, [checkUser, openWithSavedUser])

  // Kept without tokens, only once the server has confirmed who it is.
  useEffect(() => {
    if (user && getCurrentAccessToken()) saveOfflineUser(user)
  }, [user])

  // Only the theme: the account keeps the rest of the profile as it is.
  const saveTheme = useCallback(async (theme: ThemePreference) => {
    if (isNativeCapacitorApp()) {
      const { error } = await updateUserProfile(getCurrentAccessToken() ?? '', { theme })
      return error?.status ?? 200
    }
    const result = await updateProfileWeb({ theme })
    return result.data ? 200 : result.status || 503
  }, [])

  useOfflineSync({ userId: user?.id, refreshSession, saveTheme })

  useEffect(() => {
    const nextTheme = resolveThemePreference(user?.profile?.theme)
    applyThemePreference(nextTheme)
    window.localStorage.setItem(THEME_PREFERENCE_STORAGE_KEY, nextTheme)
  }, [user?.profile?.theme])

  useEffect(() => {
    if (!user) return

    const refreshNow = () => void refreshSession()
    const intervalId = window.setInterval(refreshNow, SESSION_REFRESH_INTERVAL_MS)
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') refreshNow()
    }
    const onOnline = () => refreshNow()

    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('online', onOnline)
    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('online', onOnline)
    }
  }, [user, refreshSession])

  async function signIn(email: string, password: string) {
    if (isNativeCapacitorApp()) {
      if (canUseSecureNativeSession()) {
        try {
          applySecureNativeSession(await signInNative(email, password))
          return {}
        } catch (error) {
          return { error: getNativeErrorMessage(error, 'No se pudo iniciar sesión.') }
        }
      }

      return { error: OUTDATED_NATIVE_APP_ERROR }
    }

    const result = await signInWeb(email, password)
    if (!result.data) return { error: result.error }
    if (!applyWebSession(result.data)) {
      return { error: 'No se pudo establecer la sesión en este navegador.' }
    }
    return {}
  }

  async function signUp(email: string, password: string, name: string, options: SignUpOptions = {}) {
    const updateEmailsOptIn = options.updateEmailsOptIn === true
    if (isNativeCapacitorApp()) {
      if (canUseSecureNativeSession()) {
        try {
          const result = await signUpNative(email, password, name, updateEmailsOptIn)
          if (result.requireVerification) return { requireVerification: true }
          if (result.accessToken && result.user) {
            applySecureNativeSession({ accessToken: result.accessToken, user: result.user })
          }
          return {}
        } catch (error) {
          return { error: getNativeErrorMessage(error, 'No se pudo crear la cuenta.') }
        }
      }

      return { error: OUTDATED_NATIVE_APP_ERROR }
    }

    const result = await signUpWeb(email, password, name, updateEmailsOptIn)
    if (!result.data) return { error: result.error }
    if (result.data.requireVerification) return { requireVerification: true }
    if (!applyWebSession(result.data)) {
      return { error: 'No se pudo establecer la sesión en este navegador.' }
    }
    return {}
  }

  async function verifyEmail(email: string, code: string) {
    if (isNativeCapacitorApp()) {
      if (canUseSecureNativeSession()) {
        try {
          applySecureNativeSession(await verifyEmailNative(email, code))
          return {}
        } catch (error) {
          return { error: getNativeErrorMessage(error, 'No se pudo verificar el correo.') }
        }
      }

      return { error: OUTDATED_NATIVE_APP_ERROR }
    }

    const result = await verifyEmailWeb(email, code)
    if (!result.data) return { error: result.error }
    if (!applyWebSession(result.data)) {
      return { error: 'No se pudo establecer la sesión en este navegador.' }
    }
    return {}
  }

  async function completeNativeOAuth(code: string, codeVerifier: string) {
    if (canUseSecureNativeSession()) {
      try {
        applySecureNativeSession(await exchangeOAuthCodeNative(code, codeVerifier))
        return {}
      } catch (error) {
        return { error: getNativeErrorMessage(error, 'No se pudo completar OAuth.') }
      }
    }

    return { error: OUTDATED_NATIVE_APP_ERROR }
  }

  const refreshUser = useCallback(async () => {
    await checkUser()
  }, [checkUser])

  const persistProfile = useCallback(async (profile: Record<string, unknown>) => {
    if (isNativeCapacitorApp()) {
      const session = await refreshSession()
      const accessToken = getCurrentAccessToken()
      if (!session.ok || !accessToken) {
        return 'Tu sesión ha caducado. Inicia sesión de nuevo.'
      }
      const { error } = await updateUserProfile(accessToken, profile)
      return error?.message
    }

    const session = await refreshSession()
    if (!session.ok) {
      return session.reason === 'auth'
        ? 'Tu sesión ha caducado. Inicia sesión de nuevo.'
        : 'No se pudo comprobar la sesión. Inténtalo de nuevo.'
    }

    const result = await updateProfileWeb(profile)
    return result.data ? undefined : result.error
  }, [refreshSession])

  async function updateProfile(profile: Record<string, unknown>) {
    const error = await persistProfile(profile)
    if (error) return { error }
    await checkUser()
    return {}
  }

  const themePreference = resolveThemePreference(user?.profile?.theme)

  const userId = user?.id
  const setThemePreference = useCallback(async (theme: ThemePreference) => {
    if (userId && !enqueueItemChange({ type: 'theme', theme, listId: '', itemId: '', productId: '' })) {
      return { error: 'No se pudo guardar el tema: no queda espacio en este dispositivo.' }
    }
    applyThemePreference(theme)
    window.localStorage.setItem(THEME_PREFERENCE_STORAGE_KEY, theme)
    setUser((current) => current && { ...current, profile: { ...current.profile, theme } })
    return {}
  }, [userId])

  async function signOut() {
    const signedOutUserId = user?.id
    if (isNativeCapacitorApp()) {
      if (canUseSecureNativeSession()) {
        await signOutNative().catch(() => clearNativeSecureSession())
      }
    } else {
      await signOutWeb()
    }
    replaceSupabaseClient()
    cancelListDownloads()
    if (signedOutUserId) clearOfflineData(signedOutUserId)

    setUser(null)
    setSessionUnavailable(false)
  }

  const retrySession = () => {
    setLoading(true)
    setSessionUnavailable(false)
    void checkUser()
  }

  const showUnavailableState =
    sessionUnavailable &&
    !user &&
    typeof window !== 'undefined' &&
    isProtectedPath(window.location.pathname)

  return (
    <UserContext.Provider
      value={{
        user,
        loading,
        signIn,
        signUp,
        signOut,
        verifyEmail,
        completeNativeOAuth,
        refreshUser,
        updateProfile,
        themePreference,
        setThemePreference,
      }}
    >
      {showUnavailableState ? <SessionUnavailable onRetry={retrySession} /> : children}
      {user ? <SyncStatusPill /> : null}
    </UserContext.Provider>
  )
}

export function useUser() {
  const context = useContext(UserContext)
  if (!context) throw new Error('useUser must be used within UserProvider')
  return context
}
