/** The user's catalogue, as the products page shows it. */
export const PRODUCTS_CACHE_PREFIX = 'products_cache_v1:'
export const PRODUCTS_CACHE_LEGACY_KEY = 'products'

/** The user's lists, as the dashboard shows them. */
export const LISTS_CACHE_PREFIX = 'dashboard_lists_cache_v1:'
export const LISTS_CACHE_LEGACY_KEY = 'lists'

/** Whatever its age: it is shown while the current data loads, or when there is no connection. */
export function readLocalCache<T>(key: string, legacyValueKey?: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null

    const parsed = JSON.parse(raw) as Record<string, unknown>
    const savedAt = parsed.savedAt
    if (typeof savedAt !== 'number') return null

    if ('value' in parsed) return parsed.value as T
    if (legacyValueKey && legacyValueKey in parsed) return parsed[legacyValueKey] as T

    return null
  } catch {
    return null
  }
}

export function writeLocalCache<T>(key: string, value: T, legacyValueKey?: string) {
  try {
    const payload = legacyValueKey
      ? { savedAt: Date.now(), value, [legacyValueKey]: value }
      : { savedAt: Date.now(), value }
    localStorage.setItem(key, JSON.stringify(payload))
  } catch {
    // Ignore storage write failures.
  }
}
