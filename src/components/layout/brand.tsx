import { cn } from "@/lib/utils"

export function BrandMark({
  className,
  inverted = false,
}: {
  className?: string
  inverted?: boolean
}) {
  const cell = inverted ? "bg-primary" : "bg-primary-foreground"
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-7 shrink-0 grid-cols-2 gap-[3px] p-[6px]",
        inverted ? "bg-white" : "bg-primary",
        className
      )}
    >
      <span className={cell} />
      <span className={cn(cell, "opacity-45")} />
      <span className={cn(cell, "opacity-45")} />
      <span className={cn(cell, "opacity-45")} />
    </span>
  )
}

export function Brand({
  className,
  inverted = false,
}: {
  className?: string
  inverted?: boolean
}) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <BrandMark inverted={inverted} />
      <div className="leading-none">
        <div className="text-[13px] font-semibold tracking-tight">Stackyard</div>
        <div
          className={cn(
            "mt-0.5 text-[10px] tracking-[0.14em] uppercase",
            inverted ? "text-white/60" : "text-muted-foreground"
          )}
        >
          Warehouse
        </div>
      </div>
    </div>
  )
}
