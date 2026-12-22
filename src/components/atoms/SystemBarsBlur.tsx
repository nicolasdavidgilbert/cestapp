/**
 * Blurs the content that scrolls under the status bar and the gesture bar,
 * fading into the page. Each strip reaches 2.5rem past its bar, and has no
 * height at all where there is no bar (desktop, normal browser tab).
 */
export function SystemBarsBlur() {
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-30 h-[min(var(--safe-top)*100,var(--safe-top)+2.5rem)] bg-linear-to-b from-background/80 to-background/20 mask-[linear-gradient(to_bottom,black_40%,transparent)] backdrop-blur-lg"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-[min(var(--safe-bottom)*100,var(--safe-bottom)+2.5rem)] bg-linear-to-t from-background/80 to-background/20 mask-[linear-gradient(to_top,black_40%,transparent)] backdrop-blur-lg"
      />
    </>
  )
}
