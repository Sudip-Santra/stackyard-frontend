import * as React from "react"
import {
  ArrowDownIcon,
  ArrowDownToLineIcon,
  ArrowUpFromLineIcon,
  ArrowUpIcon,
  ChevronsUpDownIcon,
  HistoryIcon,
  PackageIcon,
  SearchIcon,
} from "lucide-react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import { EmptyState, ErrorBanner, PageHeader } from "@/components/page-header"
import { MeterBar, Stat } from "@/components/stat"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { matchesPallet } from "@/features/warehouse/inventory-list"
import { StockPanels, useStockPanels } from "@/features/warehouse/stock-panels"
import { POLL_MS, useWarehouse } from "@/features/warehouse/warehouse-context"
import { useNow } from "@/hooks/use-media-query"
import { useResource } from "@/hooks/use-resource"
import { api, errorMessage } from "@/lib/api"
import {
  formatDate,
  formatDayMonth,
  formatNumber,
  formatRelative,
  formatWeekday,
} from "@/lib/format"
import type { Movement, OccupancyPoint, Pallet } from "@/lib/types"
import {
  COLUMNS,
  ROWS,
  STORAGE_CAPACITY,
  TRANSFER_POINT,
  locationSortKey,
} from "@/lib/warehouse"
import { cn } from "@/lib/utils"

export function DashboardPage() {
  const { data, occupied, free, byLocation, error, refresh } = useWarehouse()
  const history = useResource(api.occupancyHistory, { pollMs: POLL_MS })
  const movements = useResource(() => api.movements(8), { pollMs: POLL_MS })
  const panels = useStockPanels()

  const pallets = React.useMemo(() => data?.pallets ?? [], [data])
  const totalUnits = pallets.reduce((s, p) => s + p.quantity, 0)
  const now = useNow(60_000)
  const dayAgo = now - 86_400_000
  const recent = (movements.data ?? []).filter(
    (m) => new Date(m.at).getTime() >= dayAgo
  )
  const loads24 = recent.filter((m) => m.type === "load").length
  const unloads24 = recent.length - loads24
  const utilization = Math.round((occupied / STORAGE_CAPACITY) * 100)

  return (
    <div className="space-y-4">
      <PageHeader
        title="Audit dashboard"
        description="Live occupancy, 7-day history and stock for inspection"
      />

      {error && !data && (
        <ErrorBanner message={errorMessage(error)} onRetry={() => void refresh()} />
      )}

      <div className="grid grid-cols-2 gap-px border bg-border lg:grid-cols-4 [&>*]:bg-background">
        <Stat
          testId="kpi-occupied"
          label="Occupied"
          accent="occupied"
          value={data ? occupied : "–"}
          suffix={`/ ${STORAGE_CAPACITY}`}
          hint={`${utilization}% utilization`}
        >
          <MeterBar value={utilization} className="mt-2" />
        </Stat>
        <Stat
          testId="kpi-free"
          label="Free"
          accent="free"
          value={data ? free : "–"}
          suffix={`/ ${STORAGE_CAPACITY}`}
          hint="Storage locations available"
        >
          <MeterBar value={100 - utilization} tone="free" className="mt-2" />
        </Stat>
        <Stat
          label="Units in stock"
          value={data ? formatNumber(totalUnits) : "–"}
          hint={`Across ${pallets.length} pallet${pallets.length === 1 ? "" : "s"}`}
        />
        <Stat
          label="Movements · 24h"
          value={movements.data ? recent.length : "–"}
          hint={
            <span className="inline-flex items-center gap-2">
              <span className="inline-flex items-center gap-0.5">
                <ArrowDownIcon className="size-3" /> {loads24} in
              </span>
              <span className="inline-flex items-center gap-0.5">
                <ArrowUpIcon className="size-3" /> {unloads24} out
              </span>
            </span>
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="border bg-background lg:col-span-2" aria-labelledby="hist-title">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2.5 md:px-4">
            <div>
              <h2 id="hist-title" className="text-xs font-semibold">
                Occupancy · last 7 days
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Storage locations occupied vs free, per day
              </p>
            </div>
            <ul className="flex items-center gap-3 text-[11px] text-muted-foreground">
              <li className="flex items-center gap-1.5">
                <span className="size-2 bg-occupied" /> Occupied
              </li>
              <li className="flex items-center gap-1.5">
                <span className="size-2 bg-free" /> Free
              </li>
            </ul>
          </header>
          <div className="px-2 pt-4 pb-2 md:px-4">
            {history.data ? (
              <OccupancyChart data={history.data} />
            ) : history.error ? (
              <ErrorBanner message={errorMessage(history.error)} onRetry={() => void history.refresh()} />
            ) : (
              <Skeleton className="h-[220px]" />
            )}
          </div>
          <p className="border-t px-3 py-2 text-[11px] text-muted-foreground md:px-4">
            Past days show occupancy at the end of each day (23:59). Today shows
            the live count and updates as pallets move.
          </p>
        </section>

        <section className="border bg-background" aria-labelledby="rows-title">
          <header className="border-b px-3 py-2.5 md:px-4">
            <h2 id="rows-title" className="text-xs font-semibold">
              Occupancy by row
            </h2>
            <p className="text-[11px] text-muted-foreground">
              Each block is a location, A → E
            </p>
          </header>
          <ul className="divide-y">
            {ROWS.map((row) => {
              const codes = COLUMNS.map((c) => `${c}${row}`)
              const storage = codes.filter((c) => c !== TRANSFER_POINT)
              const used = storage.filter((c) => byLocation.has(c)).length
              return (
                <li key={row} className="flex items-center gap-3 px-3 py-2.5 md:px-4">
                  <span className="w-10 font-mono text-[11px] text-muted-foreground">
                    Row {row}
                  </span>
                  <span className="grid flex-1 grid-cols-5 gap-1">
                    {codes.map((c) => (
                      <span
                        key={c}
                        title={c}
                        className={cn(
                          "h-4 border",
                          c === TRANSFER_POINT
                            ? "hatch border-dashed border-transfer/60"
                            : byLocation.has(c)
                              ? "border-occupied/60 bg-occupied/70"
                              : "border-free/40 bg-free/10"
                        )}
                      />
                    ))}
                  </span>
                  <span className="tabular w-8 text-right text-[11px] font-medium">
                    {used}/{storage.length}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="min-w-0 border bg-background lg:col-span-2" aria-labelledby="inv-title">
          <InventoryTable
            pallets={pallets}
            loading={!data}
            onSelect={panels.viewLocation}
          />
        </section>
        <section className="border bg-background" aria-labelledby="act-title">
          <header className="border-b px-3 py-2.5 md:px-4">
            <h2 id="act-title" className="text-xs font-semibold">
              Recent activity
            </h2>
          </header>
          <ActivityList movements={movements.data} />
        </section>
      </div>

      <StockPanels controller={panels} />
    </div>
  )
}

/* ------------------------------------------------------------------ */

const chartConfig = {
  occupied: { label: "Occupied", color: "var(--occupied)" },
  free: { label: "Free", color: "var(--free)" },
} satisfies ChartConfig

function OccupancyChart({ data }: { data: OccupancyPoint[] }) {
  const rows = data.map((d) => ({
    ...d,
    label: d.live ? "Today" : formatWeekday(d.date),
    full: d.live ? `Today · ${formatDayMonth(d.date)} (live)` : formatDate(d.date),
  }))
  return (
    <ChartContainer config={chartConfig} className="aspect-auto h-[220px] w-full">
      <BarChart data={rows} margin={{ left: -18, right: 4, top: 4 }} barCategoryGap="22%">
        <CartesianGrid vertical={false} strokeDasharray="2 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} fontSize={11} />
        <YAxis
          domain={[0, STORAGE_CAPACITY]}
          ticks={[0, 6, 12, 18, 24]}
          tickLine={false}
          axisLine={false}
          fontSize={11}
        />
        <ChartTooltip
          cursor={{ fill: "var(--muted)", opacity: 0.6 }}
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) => payload?.[0]?.payload?.full}
            />
          }
        />
        <Bar dataKey="occupied" stackId="a" fill="var(--color-occupied)" radius={0} />
        <Bar dataKey="free" stackId="a" fill="var(--color-free)" fillOpacity={0.35} radius={0} />
      </BarChart>
    </ChartContainer>
  )
}

/* ------------------------------------------------------------------ */

type SortKey = "location" | "palletNumber" | "product" | "quantity" | "loadedAt"

function InventoryTable({
  pallets,
  loading,
  onSelect,
}: {
  pallets: Pallet[]
  loading: boolean
  onSelect: (code: string) => void
}) {
  const [query, setQuery] = React.useState("")
  const [sort, setSort] = React.useState<{ key: SortKey; dir: 1 | -1 }>({
    key: "location",
    dir: 1,
  })

  const rows = React.useMemo(() => {
    const cmp = (a: Pallet, b: Pallet) => {
      switch (sort.key) {
        case "location":
          return locationSortKey(a.location) - locationSortKey(b.location)
        case "quantity":
          return a.quantity - b.quantity
        default:
          return a[sort.key].localeCompare(b[sort.key])
      }
    }
    return pallets
      .filter((p) => matchesPallet(p, query))
      .sort((a, b) => cmp(a, b) * sort.dir)
  }, [pallets, query, sort])

  const head = (key: SortKey, label: string, className?: string) => (
    <TableHead className={className}>
      <button
        type="button"
        onClick={() =>
          setSort((s) => ({ key, dir: s.key === key ? ((-s.dir) as 1 | -1) : 1 }))
        }
        className={cn(
          "inline-flex items-center gap-1 hover:text-foreground",
          className?.includes("text-right") && "flex-row-reverse"
        )}
        aria-label={`Sort by ${label}`}
      >
        {label}
        {sort.key === key ? (
          sort.dir === 1 ? (
            <ArrowUpIcon className="size-3" />
          ) : (
            <ArrowDownIcon className="size-3" />
          )
        ) : (
          <ChevronsUpDownIcon className="size-3 opacity-40" />
        )}
      </button>
    </TableHead>
  )

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2 md:px-4">
        <h2 id="inv-title" className="text-xs font-semibold">
          Pallet inventory
          <span className="ml-1.5 font-normal text-muted-foreground tabular">
            {rows.length}
          </span>
        </h2>
        <div className="relative w-full sm:w-60">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search inventory"
            aria-label="Search inventory"
            className="h-7 pl-7"
          />
        </div>
      </header>
      {loading ? (
        <div className="space-y-2 p-3">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-7" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState icon={<PackageIcon />} title={query ? "No matches" : "Warehouse is empty"} />
      ) : (
        <div className="max-h-[420px] overflow-auto scrollbar-thin">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-background">
              <TableRow className="text-[11px] text-muted-foreground hover:bg-transparent">
                {head("location", "Loc.", "w-14 pl-3 md:pl-4")}
                {head("palletNumber", "Pallet")}
                {head("product", "Item")}
                <TableHead className="hidden md:table-cell">Barcode</TableHead>
                {head("quantity", "Qty", "text-right")}
                {head("loadedAt", "Stored", "hidden pr-3 sm:table-cell md:pr-4")}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((p) => (
                <TableRow
                  key={p.id}
                  className="cursor-pointer"
                  onClick={() => onSelect(p.location)}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault()
                      onSelect(p.location)
                    }
                  }}
                >
                  <TableCell className="pl-3 md:pl-4">
                    <span className="inline-flex h-5 w-8 items-center justify-center border border-occupied/40 bg-occupied/[0.08] font-mono text-[11px] font-semibold">
                      {p.location}
                    </span>
                  </TableCell>
                  <TableCell className="font-mono text-[11px]">{p.palletNumber}</TableCell>
                  <TableCell className="max-w-[180px] truncate">{p.product}</TableCell>
                  <TableCell className="hidden font-mono text-[11px] text-muted-foreground md:table-cell">
                    {p.barcode}
                  </TableCell>
                  <TableCell className="tabular text-right">{formatNumber(p.quantity)}</TableCell>
                  <TableCell className="hidden pr-3 text-muted-foreground sm:table-cell md:pr-4">
                    {formatRelative(p.loadedAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */

function ActivityList({ movements }: { movements?: Movement[] }) {
  if (!movements)
    return (
      <div className="space-y-2 p-3">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-9" />
        ))}
      </div>
    )
  if (movements.length === 0)
    return <EmptyState icon={<HistoryIcon />} title="No movements yet" />
  return (
    <ol className="divide-y">
      {movements.map((m) => {
        const isLoad = m.type === "load"
        return (
          <li key={m.id} className="flex items-start gap-3 px-3 py-2.5 md:px-4">
            <span
              className={cn(
                "mt-0.5 flex size-6 shrink-0 items-center justify-center border [&_svg]:size-3",
                isLoad
                  ? "border-primary/30 bg-primary/10 text-primary"
                  : "border-border bg-muted text-muted-foreground"
              )}
            >
              {isLoad ? <ArrowDownToLineIcon /> : <ArrowUpFromLineIcon />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs">
                <span className="font-mono text-[11px] font-medium">{m.palletNumber}</span>{" "}
                {isLoad ? "loaded to" : "unloaded from"}{" "}
                <span className="font-mono text-[11px] font-medium">{m.location}</span>
              </div>
              <div className="truncate text-[11px] text-muted-foreground">
                {m.product} · {m.performedBy}
              </div>
            </div>
            <time
              dateTime={m.at}
              className="shrink-0 text-[11px] text-muted-foreground tabular"
            >
              {formatRelative(m.at)}
            </time>
          </li>
        )
      })}
    </ol>
  )
}

export default DashboardPage
