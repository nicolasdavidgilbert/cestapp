import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import type { ThemePreference } from '@/src/types/auth'

export const THEME_PREFERENCE_STORAGE_KEY = 'cesta_theme_preference'

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark'
}

/**
 * Capacitor only lets the page under the system bars from WebView 140 on. In
 * older ones the bars keep the phone's own background, and its icon colour.
 */
function isDrawnUnderSystemBars() {
  const version = navigator.userAgent.match(/Chrome\/(\d+)/)?.[1]
  return Number(version) >= 140
}

export function applyThemePreference(theme: ThemePreference) {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('dark', theme === 'dark')

  // The clock and icons are drawn over the page, so they follow the app theme and not the phone's.
  if (Capacitor.isNativePlatform() && isDrawnUnderSystemBars()) {
    SystemBars.setStyle({ style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {})
  }
}

export function getStoredThemePreference() {
  if (typeof window === 'undefined') return null
  const rawStoredTheme = window.localStorage.getItem(THEME_PREFERENCE_STORAGE_KEY)
  return isThemePreference(rawStoredTheme) ? rawStoredTheme : null
}

export function resolveThemePreference(profileTheme: unknown): ThemePreference {
  if (isThemePreference(profileTheme)) return profileTheme
  return getStoredThemePreference() ?? 'dark'
}
