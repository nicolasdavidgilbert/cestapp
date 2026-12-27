/** The supermarket section above its products. */
export function CategoryHeading({ label, count }: { label: string; count: number }) {
  return (
    <h3 className="flex items-baseline gap-2 pt-2 pl-1 text-xs font-bold text-foreground/80">
      {label}
      <span className="text-[10px] font-bold text-muted-foreground">{count}</span>
    </h3>
  )
}
