import type { ReactNode } from 'react'

type SwipeAction = { label: string; icon: ReactNode; tone?: 'destructive' | 'secondary' }

type SwipeBackdropProps = {
  offset: number
  passed: boolean
  /** What swiping to each side does; nothing shows on a side without an action. */
  left?: SwipeAction
  right?: SwipeAction
}

const LEFT_TONES = {
  destructive: { idle: 'bg-destructive/25 text-destructive', passed: 'bg-destructive text-destructive-foreground' },
  secondary: { idle: 'bg-secondary/25 text-foreground', passed: 'bg-secondary text-secondary-foreground' },
}

/**
 * The action behind a swiped row, in the strip the row uncovers (the row is
 * translucent, so nothing sits under it). It firms up once past the threshold.
 */
export function SwipeBackdrop({ offset, passed, left, right }: SwipeBackdropProps) {
  const toRight = offset > 0
  const action = toRight ? right : left
  if (offset === 0 || !action) return null
  const tone = LEFT_TONES[action.tone ?? 'destructive']
  return (
    <div
      aria-hidden="true"
      style={{ width: `${Math.abs(offset)}px` }}
      className={`absolute inset-y-0 flex items-center overflow-hidden rounded-2xl text-xs font-bold whitespace-nowrap transition-colors ${
        toRight
          ? `left-0 justify-start gap-2 pl-4 ${passed ? 'bg-primary text-primary-foreground' : 'bg-primary/25 text-primary'}`
          : `right-0 justify-end gap-2 pr-4 ${passed ? tone.passed : tone.idle}`
      }`}
    >
      {toRight && action.icon}
      {action.label}
      {!toRight && action.icon}
    </div>
  )
}
