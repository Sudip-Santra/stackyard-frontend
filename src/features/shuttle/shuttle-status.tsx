import type { ShuttleState } from "@/lib/types"
import { cn } from "@/lib/utils"

const STATUS: Record<ShuttleState, { label: string; dot: string; text: string }> = {
  idle: { label: "Idle", dot: "bg-free", text: "text-free-foreground" },
  busy: { label: "Busy", dot: "bg-primary", text: "text-primary" },
  charging: { label: "Charging", dot: "bg-amber-500", text: "text-amber-600 dark:text-amber-400" },
  fault: { label: "Fault", dot: "bg-destructive", text: "text-destructive" },
}

export function ShuttleStatusBadge({
  status,
  className,
}: {
  status: ShuttleState
  className?: string
}) {
  const s = STATUS[status]
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1.5 border px-1.5 text-[11px] font-medium",
        s.text,
        className
      )}
      data-testid="shuttle-status"
    >
      <span className={cn("size-1.5", s.dot)} aria-hidden />
      {s.label}
    </span>
  )
}

export function batteryTone(pct: number) {
  if (pct <= 20) return "bg-destructive"
  if (pct <= 40) return "bg-amber-500"
  return "bg-free"
}

/** Segmented battery gauge — ten sharp cells. */
export function BatteryGauge({
  value,
  className,
  size = "default",
}: {
  value: number
  className?: string
  size?: "default" | "sm"
}) {
  const filled = Math.round(value / 10)
  return (
    <div
      role="meter"
      aria-label="Battery"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      className={cn("flex items-center gap-1", className)}
    >
      <div
        className={cn(
          "grid flex-1 grid-cols-10 gap-[3px] border p-[3px]",
          size === "sm" ? "h-3" : "h-6"
        )}
      >
        {Array.from({ length: 10 }, (_, i) => (
          <span
            key={i}
            className={cn(
              "transition-colors",
              i < filled ? batteryTone(value) : "bg-muted"
            )}
          />
        ))}
      </div>
      <span
        aria-hidden
        className={cn("w-1 bg-border", size === "sm" ? "h-1.5" : "h-3")}
      />
    </div>
  )
}
