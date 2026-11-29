import * as React from "react"
import { ArrowLeftIcon, Grid3x3Icon } from "lucide-react"
import { Link, useNavigate } from "react-router"

import { buttonVariants } from "@/components/ui/button"
import { ALL_LOCATIONS, TRANSFER_POINT } from "@/lib/warehouse"
import { cn } from "@/lib/utils"

const HATCH = {
  backgroundImage:
    "repeating-linear-gradient(135deg, color-mix(in oklch, var(--transfer) 22%, transparent) 0 4px, transparent 4px 8px)",
}

interface StatusPageProps {
  code: string
  eyebrow: string
  title: string
  description: React.ReactNode
  /** The grid cell that carries the icon (e.g. "C3"). */
  focusCell: string
  icon: React.ReactNode
  tone: "primary" | "occupied"
  detail?: React.ReactNode
}

/** Full-height status screen (404 / 403) styled as a small warehouse floor. */
export function StatusPage({
  code,
  eyebrow,
  title,
  description,
  focusCell,
  icon,
  tone,
  detail,
}: StatusPageProps) {
  const navigate = useNavigate()
  const canGoBack = typeof window !== "undefined" && window.history.length > 1

  return (
    <div className="flex min-h-[calc(100svh-10rem)] items-center justify-center py-10 md:min-h-[calc(100svh-3rem)]">
      <div className="flex w-full max-w-3xl flex-col items-center gap-10 md:flex-row md:gap-14">
        {/* Illustration: the floor with one highlighted cell */}
        <div className="relative shrink-0" aria-hidden>
          <div className="grid w-52 grid-cols-5 gap-1.5 border bg-background p-3 shadow-sm md:w-60">
            {ALL_LOCATIONS.map((cell, i) => {
              const focus = cell === focusCell
              const transfer = cell === TRANSFER_POINT
              return (
                <span
                  key={cell}
                  style={{ animationDelay: `${i * 20}ms`, ...(transfer ? HATCH : {}) }}
                  className={cn(
                    "flex aspect-square animate-in items-center justify-center duration-500 fill-mode-both fade-in zoom-in-90 [&_svg]:size-4",
                    transfer && "border border-dashed border-transfer/50",
                    !transfer && !focus && "border border-border bg-muted/40",
                    focus &&
                      (tone === "primary"
                        ? "border-2 border-dashed border-primary bg-primary/10 text-primary"
                        : "border-2 border-occupied bg-occupied/10 text-occupied-foreground")
                  )}
                >
                  {focus && icon}
                </span>
              )
            })}
          </div>
          <span
            className={cn(
              "absolute -top-3 -right-3 px-2 py-0.5 font-mono text-[11px] font-semibold text-white shadow-md",
              tone === "primary" ? "bg-primary" : "bg-occupied"
            )}
          >
            {code}
          </span>
        </div>

        {/* Copy + actions */}
        <div className="text-center md:text-left">
          <div
            className={cn(
              "text-[10px] font-medium tracking-[0.16em] uppercase",
              tone === "primary" ? "text-primary" : "text-occupied-foreground"
            )}
          >
            {eyebrow}
          </div>
          <div className="mt-2 font-mono text-6xl leading-none font-semibold tracking-tighter text-foreground/90 md:text-7xl">
            {code}
          </div>
          <h1 className="mt-4 text-lg font-semibold tracking-tight md:text-xl">{title}</h1>
          <p className="mx-auto mt-2 max-w-sm text-xs/relaxed text-muted-foreground md:mx-0">
            {description}
          </p>
          {detail && <div className="mt-3">{detail}</div>}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 md:justify-start">
            <Link to="/" className={buttonVariants({ size: "lg" })}>
              <Grid3x3Icon />
              Back to warehouse map
            </Link>
            {canGoBack && (
              <button
                type="button"
                onClick={() => navigate(-1)}
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "border-destructive/40 bg-transparent text-destructive hover:border-destructive/60 hover:bg-destructive/5 hover:text-destructive dark:border-destructive/50 dark:bg-transparent dark:hover:bg-destructive/10"
                )}
              >
                <ArrowLeftIcon />
                Go back
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
