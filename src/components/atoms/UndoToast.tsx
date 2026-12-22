'use client'

type UndoToastProps = {
  /** Changes for each new toast, so it animates in again. */
  entryId?: number
  message?: string | null
  onUndo: () => void
}

/** Toast with an undo button, above the bottom navigation. */
export function UndoToast({ entryId, message, onUndo }: UndoToastProps) {
  if (!message) return null

  return (
    <div
      key={entryId}
      role="status"
      className="fixed bottom-[calc(var(--safe-bottom)+7rem)] left-1/2 z-70 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 animate-list-item-in items-center justify-between gap-3 rounded-2xl border border-border bg-foreground py-2 pr-2 pl-4 text-xs font-bold text-background shadow-xl"
    >
      <span className="min-w-0 truncate">{message}</span>
      <button
        type="button"
        onClick={onUndo}
        className="shrink-0 rounded-xl bg-background/15 px-3 py-2 text-xs font-black tracking-wide text-background uppercase transition-colors hover:bg-background/25"
      >
        Deshacer
      </button>
    </div>
  )
}
