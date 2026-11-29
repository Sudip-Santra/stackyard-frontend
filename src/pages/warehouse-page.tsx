import { ArrowDownToLineIcon } from "lucide-react"
import { Link } from "react-router"

import { ErrorBanner, PageHeader } from "@/components/page-header"
import { MeterBar, Stat } from "@/components/stat"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/features/auth/auth-context"
import { BatteryGauge, ShuttleStatusBadge } from "@/features/shuttle/shuttle-status"
import { FloorGrid, Legend } from "@/features/warehouse/floor-grid"
import { InventoryList } from "@/features/warehouse/inventory-list"
import { StockPanels, useStockPanels } from "@/features/warehouse/stock-panels"
import { useChangedLocations } from "@/features/warehouse/use-changed-locations"
import { useWarehouse } from "@/features/warehouse/warehouse-context"
import { errorMessage } from "@/lib/api"
import { STORAGE_CAPACITY } from "@/lib/warehouse"

export function WarehousePage() {
  const { can } = useAuth()
  const { data, byLocation, occupied, free, error, refresh, loading } =
    useWarehouse()
  const panels = useStockPanels()
  const changed = useChangedLocations(byLocation, !!data)
  const selected =
    panels.open && panels.panel?.kind === "location" ? panels.panel.code : null

  const utilization = Math.round((occupied / STORAGE_CAPACITY) * 100)

  return (
    <div className="space-y-4">
      <PageHeader
        title="Warehouse map"
        description="5 × 5 floor · 24 storage locations · A1 transfer point"
        actions={
          can("stock:operate") && (
            <Button
              onClick={() => panels.startLoad()}
              disabled={!data || free === 0}
              data-testid="open-load"
            >
              <ArrowDownToLineIcon />
              Load pallet
            </Button>
          )
        }
      />

      {error && !data && (
        <ErrorBanner message={errorMessage(error)} onRetry={() => void refresh()} />
      )}

      {/* Stat strip */}
      <div className="grid grid-cols-2 gap-px border bg-border md:grid-cols-4 [&>*]:bg-background">
        <Stat
          label="Occupied"
          accent="occupied"
          value={data ? occupied : "–"}
          suffix={`/ ${STORAGE_CAPACITY}`}
        />
        <Stat label="Free" accent="free" value={data ? free : "–"} suffix="locations" />
        <Stat label="Utilization" value={data ? `${utilization}%` : "–"}>
          <MeterBar value={utilization} className="mt-2" />
        </Stat>
        <Link
          to="/shuttle"
          className="block transition-colors hover:bg-muted/50"
          aria-label="Shuttle status"
        >
          <Stat
            label={data ? `Shuttle ${data.shuttle.code}` : "Shuttle"}
            value={data ? `${data.shuttle.battery}%` : "–"}
            suffix={data && <ShuttleStatusBadge status={data.shuttle.status} className="ml-1" />}
          >
            {data && <BatteryGauge value={data.shuttle.battery} size="sm" className="mt-2" />}
          </Stat>
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* Floor map */}
        <section className="border bg-background" aria-labelledby="floor-title">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2.5 md:px-4">
            <h2 id="floor-title" className="text-xs font-semibold">
              Floor plan
            </h2>
            <Legend />
          </header>
          <div className="p-3 md:p-5">
            {loading ? (
              <GridSkeleton />
            ) : (
              <div className="mx-auto max-w-[680px]">
                <FloorGrid
                  byLocation={byLocation}
                  selected={selected}
                  highlighted={changed}
                  shuttleCode={data?.shuttle.code}
                  onSelect={panels.viewLocation}
                />
              </div>
            )}
            <p className="mt-3 text-center text-[11px] text-muted-foreground">
              Select a location to see its pallet
              {can("stock:operate") ? " or load/unload" : ""}.
            </p>
          </div>
        </section>

        {/* Inventory */}
        <section
          className="flex max-h-[520px] flex-col border bg-background lg:max-h-none"
          aria-labelledby="stock-title"
        >
          <header className="flex items-center justify-between border-b px-3 py-2.5 md:px-4">
            <h2 id="stock-title" className="text-xs font-semibold">
              In stock
            </h2>
            <span className="tabular text-[11px] text-muted-foreground">
              {data ? `${occupied} pallet${occupied === 1 ? "" : "s"}` : ""}
            </span>
          </header>
          {data ? (
            <InventoryList
              pallets={data.pallets}
              selected={selected}
              onSelect={panels.viewLocation}
              className="min-h-0 flex-1"
            />
          ) : (
            <div className="space-y-2 p-3">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-9" />
              ))}
            </div>
          )}
        </section>
      </div>

      <StockPanels controller={panels} />
    </div>
  )
}

function GridSkeleton() {
  return (
    <div className="mx-auto grid max-w-[680px] grid-cols-5 gap-1.5 pl-4">
      {Array.from({ length: 25 }, (_, i) => (
        <Skeleton key={i} className="aspect-square" />
      ))}
    </div>
  )
}

export default WarehousePage
