export function formatPrice(value: number) {
  return `${value.toFixed(2)} EUR`
}

export function parseOptionalPrice(value: string): number | null | undefined {
  const normalized = value.trim().replace(',', '.')
  if (!normalized) return null

  const parsed = Number(normalized)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
}

export function parseRequiredPrice(value: string): number | undefined {
  const parsed = parseOptionalPrice(value)
  return typeof parsed === 'number' ? parsed : undefined
}

const MAX_PRICE = 99999.99

/** A price typed while shopping, in cents; undefined if it cannot be saved. */
export function parseShoppingPrice(value: string): number | undefined {
  const parsed = parseRequiredPrice(value)
  if (parsed === undefined) return undefined
  const rounded = Math.round(parsed * 100) / 100
  return rounded <= MAX_PRICE ? rounded : undefined
}

/** Items shown before the server has created them; never saved on the device. */
export const OPTIMISTIC_ID_PREFIX = 'optimistic-'

export function createOptimisticId(prefix: string) {
  const suffix =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : Date.now() + '-' + Math.random().toString(36).slice(2, 10)

  return prefix + '-' + suffix
}
