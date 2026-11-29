import * as React from "react"

import { cn } from "@/lib/utils"

/** Compact metric block used in stat strips and KPI cards. */
export function Stat({
  label,
  value,
  suffix,
  hint,
  accent,
  children,
  className,
  testId,
}: {
  label: React.ReactNode
  value: React.ReactNode
  suffix?: React.ReactNode
  hint?: React.ReactNode
  accent?: "free" | "occupied" | "primary"
  children?: React.ReactNode
  className?: string
  /** data-testid on the value, for end-to-end tests. */
  testId?: string
}) {
  return (
    <div className={cn("relative min-w-0 px-3 py-3 md:px-4", className)}>
      <div className="flex items-center gap-1.5 text-[10px] font-medium tracking-[0.12em] text-muted-foreground uppercase">
        {accent && (
          <span
            aria-hidden
            className={cn(
              "size-1.5",
              accent === "free" && "bg-free",
              accent === "occupied" && "bg-occupied",
              accent === "primary" && "bg-primary"
            )}
          />
        )}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-1.5 flex items-baseline gap-1">
        <span
          data-testid={testId}
          className="tabular text-xl leading-none font-semibold tracking-tight md:text-2xl"
        >
          {value}
        </span>
        {suffix && (
          <span className="text-xs text-muted-foreground">{suffix}</span>
        )}
      </div>
      {hint && (
        <div className="mt-1 truncate text-[11px] text-muted-foreground">
          {hint}
        </div>
      )}
      {children}
    </div>
  )
}

export function MeterBar({
  value,
  className,
  tone = "occupied",
}: {
  value: number
  className?: string
  tone?: "occupied" | "free" | "primary"
}) {
  return (
    <div
      className={cn("h-1 w-full bg-muted", className)}
      role="presentation"
    >
      <div
        className={cn(
          "h-full transition-[width] duration-500",
          tone === "occupied" && "bg-occupied",
          tone === "free" && "bg-free",
          tone === "primary" && "bg-primary"
        )}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  )
}
