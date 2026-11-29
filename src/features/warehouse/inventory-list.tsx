import * as React from "react"
import { PackageIcon, SearchIcon } from "lucide-react"

import { EmptyState } from "@/components/page-header"
import { Input } from "@/components/ui/input"
import { formatNumber } from "@/lib/format"
import type { Pallet } from "@/lib/types"
import { locationSortKey } from "@/lib/warehouse"
import { cn } from "@/lib/utils"

export function matchesPallet(p: Pallet, q: string) {
  const s = q.trim().toLowerCase()
  if (!s) return true
  return [p.palletNumber, p.barcode, p.product, p.location].some((v) =>
    v.toLowerCase().includes(s)
  )
}

export function InventoryList({
  pallets,
  selected,
  onSelect,
  className,
}: {
  pallets: Pallet[]
  selected?: string | null
  onSelect: (code: string) => void
  className?: string
}) {
  const [query, setQuery] = React.useState("")
  const rows = React.useMemo(
    () =>
      pallets
        .filter((p) => matchesPallet(p, query))
        .sort((a, b) => locationSortKey(a.location) - locationSortKey(b.location)),
    [pallets, query]
  )

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="relative border-b p-2">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-4.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search pallet, barcode, item, location"
          aria-label="Search stock"
          className="h-7 border-transparent bg-muted/60 pl-7 focus-visible:bg-background dark:bg-muted/40"
        />
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={<PackageIcon />} title={query ? "No matches" : "No stock"}>
          {query
            ? "Try a different pallet number, barcode or item."
            : "Loaded pallets will appear here."}
        </EmptyState>
      ) : (
        <ul className="scrollbar-thin min-h-0 flex-1 divide-y overflow-y-auto">
          {rows.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onSelect(p.location)}
                className={cn(
                  "flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none",
                  selected === p.location && "bg-muted"
                )}
              >
                <span className="flex h-7 w-9 shrink-0 items-center justify-center border border-occupied/40 bg-occupied/[0.08] font-mono text-[11px] font-semibold">
                  {p.location}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium">
                    {p.product}
                  </span>
                  <span className="block truncate font-mono text-[10px] text-muted-foreground">
                    {p.palletNumber} · {p.barcode}
                  </span>
                </span>
                <span className="tabular shrink-0 text-xs font-medium">
                  {formatNumber(p.quantity)}
                  <span className="ml-0.5 text-[10px] font-normal text-muted-foreground">
                    pcs
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
