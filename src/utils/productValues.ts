import type { ProductRecord } from '@/src/types/product'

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

/** A new product, complete from the start: the server keeps this id. */
export function createProductRecord(title: string, description: string | null, price: number | null): ProductRecord {
  const now = new Date().toISOString()
  return { id: crypto.randomUUID(), title, description, current_price: price, created_at: now, updated_at: now }
}
