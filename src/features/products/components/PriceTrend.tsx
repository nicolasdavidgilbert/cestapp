'use client'

import { useState, type PointerEvent } from 'react'
import type { PriceHistory } from '@/src/features/products/types'
import { formatPrice } from '@/src/utils/productValues'

const formatDay = (date: string) => new Date(date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })

/** How much the price has changed since the first one saved; null if there is nothing to compare. */
function describeChange(first: PriceHistory, last: PriceHistory) {
  const since = new Date(first.created_at).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })
  if (first.price === last.price) return `Igual que en ${since}`
  if (first.price <= 0) return null
  const percent = (Math.abs(last.price - first.price) / first.price) * 100
  const amount = percent < 1 ? 'menos del 1 %' : `${Math.round(percent)} %`
  return last.price > first.price ? `↑ Ha subido ${amount} desde ${since}` : `↓ Ha bajado ${amount} desde ${since}`
}

/** The prices over time. The list of prices below it has the same data as text. */
export function PriceTrend({ history }: { history: PriceHistory[] }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  if (history.length < 2) return null

  const entries = [...history].sort((a, b) => a.created_at.localeCompare(b.created_at))
  const first = entries[0]
  const last = entries[entries.length - 1]
  const times = entries.map((entry) => new Date(entry.created_at).getTime())
  const span = times[times.length - 1] - times[0]
  const prices = entries.map((entry) => entry.price)
  const min = Math.min(...prices)
  const max = Math.max(...prices)

  // In percent of the plot, so that it fits any width.
  const points = entries.map((entry, index) => ({
    x: span > 0 ? ((times[index] - times[0]) / span) * 100 : (index / (entries.length - 1)) * 100,
    y: max > min ? ((max - entry.price) / (max - min)) * 100 : 50,
  }))
  // A price stays the same until the next one: steps, not slopes.
  const path = points.map(({ x, y }, index) => (index === 0 ? `M${x} ${y}` : `H${x} V${y}`)).join(' ')

  const active = Math.min(activeIndex ?? entries.length - 1, entries.length - 1)
  const change = describeChange(first, last)

  const showNearest = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const x = ((event.clientX - box.left) / box.width) * 100
    setActiveIndex(points.reduce((best, point, index) => (Math.abs(point.x - x) < Math.abs(points[best].x - x) ? index : best), 0))
  }

  return (
    <figure className="space-y-3 rounded-3xl bg-muted/20 p-5 ring-1 ring-border/20">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="text-sm font-bold text-foreground">{change}</span>
        <span className="text-xs font-medium text-muted-foreground tabular-nums">
          {formatDay(entries[active].created_at)} · {formatPrice(entries[active].price)}
        </span>
      </figcaption>

      <div className="flex gap-3">
        <div className="flex flex-col justify-between text-[10px] font-medium text-muted-foreground tabular-nums" aria-hidden="true">
          <span>{max.toFixed(2)}</span>
          {max > min && <span>{min.toFixed(2)}</span>}
        </div>
        <div
          className="relative flex-1 touch-pan-y py-2"
          onPointerDown={showNearest}
          onPointerMove={showNearest}
          onPointerLeave={() => setActiveIndex(null)}
        >
          <div className="relative mx-1.5 h-24" role="img" aria-label={`Precio entre ${formatDay(first.created_at)} y ${formatDay(last.created_at)}: de ${formatPrice(first.price)} a ${formatPrice(last.price)}`}>
            <span className="absolute inset-y-0 w-px bg-border" style={{ left: `${points[active].x}%` }} />
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible text-primary" aria-hidden="true">
              <path d={path} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <span
              className="absolute size-2.5 -translate-1/2 rounded-full bg-primary ring-2 ring-muted"
              style={{ left: `${points[active].x}%`, top: `${points[active].y}%` }}
            />
          </div>
        </div>
      </div>

      <div className="flex justify-between text-[10px] font-medium text-muted-foreground" aria-hidden="true">
        <span>{formatDay(first.created_at)}</span>
        <span>{formatDay(last.created_at)}</span>
      </div>
    </figure>
  )
}
