/** How often a product is ticked off as bought. */
export type ProductHabit = {
  product_id: string
  /** Different days it was bought. */
  times: number
  last_at: string
  /** Average days between purchases; null with fewer than three. */
  every_days: number | null
}
export type ProductHabits = ReadonlyMap<string, ProductHabit>

const DAY_MS = 24 * 60 * 60 * 1000
/** What was bought this long ago counts half. */
const HALF_LIFE_DAYS = 60

const daysSince = (date: string, now: number) => Math.max(0, (now - new Date(date).getTime()) / DAY_MS)

/** The more often and the more recently, the higher; 0 if it was never bought. */
export function habitScore(habit: ProductHabit | undefined, now: number) {
  return habit ? habit.times * 0.5 ** (daysSince(habit.last_at, now) / HALF_LIFE_DAYS) : 0
}

/** Whether it is about time to buy it again. After missing it several times, it is no longer a habit. */
export function isDue(habit: ProductHabit | undefined, now: number) {
  if (!habit?.every_days) return false
  const every = Math.max(habit.every_days, 2)
  const since = daysSince(habit.last_at, now)
  return since >= every * 0.8 && since <= every * 4
}

export function describeFrequency({ every_days: every }: ProductHabit) {
  if (every === null) return 'Lo sueles comprar'
  if (every < 2) return 'Lo sueles comprar casi a diario'
  if (every >= 5.5 && every < 9) return 'Lo sueles comprar cada semana'
  if (every >= 12 && every < 17) return 'Lo sueles comprar cada dos semanas'
  if (every >= 26 && every < 36) return 'Lo sueles comprar cada mes'
  return `Lo sueles comprar cada ${Math.round(every)} días`
}

/** Most usual first; the rest stay as they were. */
export function sortByHabit<T extends { id: string }>(products: T[], habits: ProductHabits, now: number): T[] {
  return [...products].sort((a, b) => habitScore(habits.get(b.id), now) - habitScore(habits.get(a.id), now))
}
