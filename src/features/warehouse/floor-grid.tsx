import * as React from "react"
import { ArrowLeftRightIcon } from "lucide-react"

import type { Pallet } from "@/lib/types"
import { COLUMNS, ROWS, TRANSFER_POINT } from "@/lib/warehouse"
import { cn } from "@/lib/utils"

export type LocationState = "free" | "occupied" | "transfer"

export function locationState(code: string, pallet?: Pallet): LocationState {
  if (code === TRANSFER_POINT) return "transfer"
  return pallet ? "occupied" : "free"
}

export function StateGlyph({
  state,
  className,
}: {
  state: LocationState
  className?: string
}) {
  if (state === "transfer")
    return <ArrowLeftRightIcon className={cn("size-3", className)} aria-hidden />
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block size-2.5 bg-current",
        className
      )}
    />
  )
}

export const STATE_LABEL: Record<LocationState, string> = {
  free: "Free",
  occupied: "Occupied",
  transfer: "Transfer",
}

export const STATE_TEXT: Record<LocationState, string> = {
  free: "text-free-foreground",
  occupied: "text-occupied-foreground",
  transfer: "text-transfer",
}

export function Legend({ className }: { className?: string }) {
  const items: { state: LocationState; label: string; swatch: string }[] = [
    { state: "free", label: "Free storage", swatch: "border-free/50 bg-free/15" },
    {
      state: "occupied",
      label: "Occupied",
      swatch: "border-occupied/50 bg-occupied/15",
    },
    {
      state: "transfer",
      label: "Transfer point A1",
      swatch: "hatch border-dashed border-transfer/70",
    },
  ]
  return (
    <ul
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground",
        className
      )}
      aria-label="Legend"
    >
      {items.map((i) => (
        <li key={i.state} className="flex items-center gap-1.5">
          <span
            className={cn(
              "flex size-4 items-center justify-center border",
              i.swatch,
              STATE_TEXT[i.state]
            )}
          >
            {i.state === "transfer" && (
              <StateGlyph state={i.state} className="size-2" />
            )}
          </span>
          {i.label}
        </li>
      ))}
    </ul>
  )
}

interface FloorGridProps {
  byLocation: Map<string, Pallet>
  selected?: string | null
  highlighted?: Set<string>
  shuttleCode?: string
  onSelect: (code: string) => void
}

export function FloorGrid({
  byLocation,
  selected,
  highlighted,
  shuttleCode,
  onSelect,
}: FloorGridProps) {
  return (
    <div
      className="grid grid-cols-[auto_repeat(5,minmax(0,1fr))] gap-1 sm:gap-1.5"
      role="grid"
      aria-label="Warehouse floor, 5 by 5"
    >
      <span />
      {COLUMNS.map((c) => (
        <span
          key={c}
          className="pb-0.5 text-center font-mono text-[10px] font-medium text-muted-foreground"
          aria-hidden
        >
          {c}
        </span>
      ))}
      {ROWS.map((row) => (
        <React.Fragment key={row}>
          <span
            className="flex items-center pr-1 font-mono text-[10px] font-medium text-muted-foreground sm:pr-1.5"
            aria-hidden
          >
            {row}
          </span>
          {COLUMNS.map((col) => {
            const code = `${col}${row}`
            return (
              <Cell
                key={code}
                code={code}
                pallet={byLocation.get(code)}
                selected={selected === code}
                highlighted={highlighted?.has(code)}
                shuttleCode={code === TRANSFER_POINT ? shuttleCode : undefined}
                onSelect={onSelect}
              />
            )
          })}
        </React.Fragment>
      ))}
    </div>
  )
}

const Cell = React.memo(function Cell({
  code,
  pallet,
  selected,
  highlighted,
  shuttleCode,
  onSelect,
}: {
  code: string
  pallet?: Pallet
  selected: boolean
  highlighted?: boolean
  shuttleCode?: string
  onSelect: (code: string) => void
}) {
  const state = locationState(code, pallet)
  const label =
    state === "transfer"
      ? `${code}, transfer point`
      : state === "occupied"
        ? `${code}, occupied by pallet ${pallet!.palletNumber}, ${pallet!.product}`
        : `${code}, free`

  return (
    <button
      type="button"
      role="gridcell"
      aria-label={label}
      aria-selected={selected}
      data-location={code}
      data-state={state}
      onClick={() => onSelect(code)}
      className={cn(
        "group relative flex aspect-square min-w-0 sm:aspect-[5/4] xl:aspect-[4/3] flex-col justify-between overflow-hidden border p-1.5 text-left transition-[background-color,box-shadow,border-color] duration-200 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-2 lg:p-2.5",
        state === "free" &&
          "border-free/35 bg-free/[0.06] hover:border-free/60 hover:bg-free/[0.12]",
        state === "occupied" &&
          "border-occupied/40 bg-occupied/[0.08] hover:border-occupied/70 hover:bg-occupied/[0.15]",
        state === "transfer" &&
          "hatch border-dashed border-transfer/60 hover:border-transfer",
        selected &&
          "ring-2 ring-foreground ring-offset-1 ring-offset-background",
        highlighted && "animate-[cell-flash_1.6s_ease-out]"
      )}
    >
      <span className="flex items-start justify-between gap-1">
        <span className="font-mono text-[11px] leading-none font-semibold tracking-tight sm:text-xs">
          {code}
        </span>
        {state === "transfer" && (
          <StateGlyph state={state} className={STATE_TEXT[state]} />
        )}
      </span>

      <span className="min-w-0 space-y-0.5">
        {state === "occupied" && (
          <span className="hidden min-w-0 flex-col sm:flex">
            <span className="truncate font-mono text-[10px] text-foreground/80 lg:text-[11px]">
              {pallet!.palletNumber}
            </span>
            <span className="hidden truncate text-[10px] text-muted-foreground lg:block">
              {pallet!.product}
            </span>
          </span>
        )}
        {state === "transfer" && shuttleCode && (
          <span className="hidden w-fit bg-transfer px-1 font-mono text-[9px] leading-4 text-background sm:block">
            {shuttleCode}
          </span>
        )}
        <span
          className={cn(
            "block truncate text-[9px] font-medium uppercase sm:text-[10px] sm:tracking-wide",
            STATE_TEXT[state]
          )}
        >
          {STATE_LABEL[state]}
        </span>
      </span>
    </button>
  )
})
