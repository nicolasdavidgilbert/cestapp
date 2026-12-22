'use client'

type PullToRefreshIndicatorProps = {
  /** How far the page has been pulled, in pixels. */
  pull: number
  /** Pulled far enough: releasing refreshes. */
  ready: boolean
  refreshing: boolean
}

/** Round indicator that comes down from the top while pulling to refresh. */
export function PullToRefreshIndicator({ pull, ready, refreshing }: PullToRefreshIndicatorProps) {
  if (pull === 0 && !refreshing) return null
  const offset = refreshing ? 72 : pull
  return (
    <div
      role="status"
      aria-label={refreshing ? 'Actualizando' : ready ? 'Suelta para actualizar' : 'Desliza para actualizar'}
      className="pointer-events-none fixed top-(--safe-top) left-1/2 z-50 -translate-x-1/2"
      style={{ transform: `translateY(${offset - 44}px)`, transition: pull === 0 ? 'transform 200ms ease-out' : 'none' }}
    >
      <div
        className={`flex h-10 w-10 items-center justify-center rounded-full border border-border bg-muted shadow-xl ${
          ready || refreshing ? 'text-secondary' : 'text-muted-foreground'
        }`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={2.5}
          stroke="currentColor"
          className={`h-5 w-5 ${refreshing ? 'animate-spin' : ''}`}
          style={refreshing ? undefined : { rotate: `${Math.min(pull / 72, 1) * 270}deg` }}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
          />
        </svg>
      </div>
    </div>
  )
}
