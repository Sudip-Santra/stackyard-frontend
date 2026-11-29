import * as React from "react"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  HistoryIcon,
  SearchIcon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

import { UserAvatar } from "@/components/layout/user-menu"
import { EmptyState, ErrorBanner, PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  ACTION_META,
  MODULES,
  MODULE_META,
  TIME_RANGES,
  rangeBounds,
  type TimeRange,
} from "@/features/activity/activity-meta"
import {
  ActivityPanel,
  ModuleBadge,
  OutcomeBadge,
} from "@/features/activity/activity-panel"
import { notifyUnauthorized } from "@/features/auth/auth-events"
import { ApiError, api, errorMessage, onDataChange } from "@/lib/api"
import {
  dayKey,
  formatDayHeading,
  formatRelative,
  formatTime,
} from "@/lib/format"
import type {
  ActivityEntry,
  ActivityModule,
  ActivityOutcome,
  ActivityPage,
  ActivityQuery,
} from "@/lib/types"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 50
const POLL_MS = 5000

interface Filters {
  q: string
  range: TimeRange
  custom: { from: string; to: string }
  modules: ActivityModule[]
  outcome: ActivityOutcome | "all"
}

const DEFAULT_FILTERS: Filters = {
  q: "",
  range: "7d",
  custom: { from: "", to: "" },
  modules: [],
  outcome: "all",
}

function toQuery(f: Filters, page: number): ActivityQuery {
  return {
    ...rangeBounds(f.range, Date.now(), f.custom),
    q: f.q.trim() || undefined,
    modules: f.modules.length ? f.modules : undefined,
    outcome: f.outcome === "all" ? undefined : f.outcome,
    offset: page * PAGE_SIZE,
    limit: PAGE_SIZE,
  }
}

/** Fetches a page of activity, re-fetching on filter change, data change and every 5s. */
function useActivity(filters: Filters, page: number) {
  const [data, setData] = React.useState<ActivityPage>()
  const [error, setError] = React.useState<Error>()
  // The filters/page the current data was fetched for; differs while a new request is pending.
  const [settled, setSettled] = React.useState<{ filters: Filters; page: number }>()
  const reqId = React.useRef(0)
  const args = React.useRef({ filters, page })
  React.useEffect(() => {
    args.current = { filters, page }
  })

  const fetchNow = React.useCallback(async () => {
    const id = ++reqId.current
    const requested = args.current
    try {
      const res = await api.activity(
        toQuery(args.current.filters, args.current.page)
      )
      if (id !== reqId.current) return
      setData(res)
      setSettled(requested)
      setError(undefined)
    } catch (err) {
      if (id !== reqId.current) return
      if (err instanceof ApiError && err.status === 401) notifyUnauthorized()
      setError(err instanceof Error ? err : new Error(String(err)))
    } finally {
      if (id === reqId.current) setSettled(requested)
    }
  }, [])

  React.useEffect(() => {
    void fetchNow()
  }, [filters, page, fetchNow])

  React.useEffect(() => {
    const unsub = onDataChange(() => void fetchNow())
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") void fetchNow()
    }, POLL_MS)
    return () => {
      unsub()
      window.clearInterval(t)
    }
  }, [fetchNow])

  const loading = settled?.filters !== filters || settled?.page !== page
  return { data, error, loading, refresh: () => fetchNow() }
}

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = React.useState(value)
  React.useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms)
    return () => window.clearTimeout(t)
  }, [value, ms])
  return v
}

export function ActivityLogPage() {
  const [search, setSearch] = React.useState("")
  const q = useDebounced(search, 250)
  const [range, setRange] = React.useState<TimeRange>(DEFAULT_FILTERS.range)
  const [custom, setCustom] = React.useState(DEFAULT_FILTERS.custom)
  const [modules, setModules] = React.useState<ActivityModule[]>([])
  const [outcome, setOutcome] = React.useState<Filters["outcome"]>("all")
  const [page, setPage] = React.useState(0)

  const filters = React.useMemo<Filters>(
    () => ({ q, range, custom, modules, outcome }),
    [q, range, custom, modules, outcome]
  )
  // Any filter change returns to the first page.
  const [lastFilters, setLastFilters] = React.useState(filters)
  if (filters !== lastFilters) {
    setLastFilters(filters)
    setPage(0)
  }

  const { data, error, loading, refresh } = useActivity(filters, page)
  const items = React.useMemo(() => data?.items ?? [], [data])
  const total = data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const [panelOpen, setPanelOpen] = React.useState(false)
  const [selected, setSelected] = React.useState<ActivityEntry>()
  const index = selected ? items.findIndex((e) => e.id === selected.id) : -1

  const openEntry = (e: ActivityEntry) => {
    setSelected(e)
    setPanelOpen(true)
  }

  const filtersActive =
    !!search ||
    range !== DEFAULT_FILTERS.range ||
    modules.length > 0 ||
    outcome !== "all"

  const clearFilters = () => {
    setSearch("")
    setRange(DEFAULT_FILTERS.range)
    setCustom(DEFAULT_FILTERS.custom)
    setModules([])
    setOutcome("all")
  }

  const toggleModule = (m: ActivityModule) =>
    setModules((cur) =>
      cur.includes(m) ? cur.filter((x) => x !== m) : [...cur, m]
    )

  const [exporting, setExporting] = React.useState(false)
  const exportCsv = async () => {
    setExporting(true)
    try {
      const res = await api.activity({
        ...toQuery(filters, 0),
        offset: 0,
        limit: 10_000,
      })
      downloadCsv(res.items)
      toast.success(`Exported ${res.items.length} events`)
    } catch (err) {
      toast.error("Export failed", { description: errorMessage(err) })
    } finally {
      setExporting(false)
    }
  }

  const moduleTotal = data
    ? Object.values(data.moduleCounts).reduce((a, b) => a + b, 0)
    : 0

  return (
    <div className="space-y-4">
      <PageHeader
        title="Activity log"
        description="Every sign-in, stock movement, shuttle transfer and user change, recorded as it happens"
        actions={
          <Button
            variant="outline"
            onClick={exportCsv}
            disabled={exporting || !total}
          >
            <DownloadIcon />
            Export CSV
          </Button>
        }
      />

      {/* Filters */}
      <section className="border bg-background" aria-label="Filters">
        <div className="flex flex-col gap-2 p-2 md:flex-row md:items-center">
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search events, users, pallets, locations, request or session IDs"
              aria-label="Search activity"
              className="pl-7"
              data-testid="activity-search"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Clear search"
              >
                <XIcon className="size-3.5" />
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <Select
              items={TIME_RANGES}
              value={range}
              onValueChange={(v) => v && setRange(v as TimeRange)}
            >
              <SelectTrigger
                className="w-full md:w-40"
                aria-label="Time range"
                data-testid="activity-range"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIME_RANGES.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div
              className="flex shrink-0 border"
              role="radiogroup"
              aria-label="Outcome"
            >
              {(["all", "success", "failure"] as const).map((o) => (
                <button
                  key={o}
                  type="button"
                  role="radio"
                  aria-checked={outcome === o}
                  onClick={() => setOutcome(o)}
                  className={cn(
                    "h-[30px] border-r px-2.5 text-xs font-medium transition-colors last:border-r-0",
                    outcome === o
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {o === "all" ? "All" : o === "success" ? "Success" : "Failed"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {range === "custom" && (
          <div className="flex flex-col gap-2 border-t px-2 py-2 sm:flex-row sm:items-center">
            <label className="flex flex-1 items-center gap-2 text-[11px] text-muted-foreground">
              <span className="w-8 shrink-0">From</span>
              <Input
                type="datetime-local"
                value={custom.from}
                max={custom.to || undefined}
                onChange={(e) =>
                  setCustom((c) => ({ ...c, from: e.target.value }))
                }
              />
            </label>
            <label className="flex flex-1 items-center gap-2 text-[11px] text-muted-foreground">
              <span className="w-8 shrink-0">To</span>
              <Input
                type="datetime-local"
                value={custom.to}
                min={custom.from || undefined}
                onChange={(e) =>
                  setCustom((c) => ({ ...c, to: e.target.value }))
                }
              />
            </label>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 border-t px-2 py-2">
          <ModuleChip
            active={modules.length === 0}
            onClick={() => setModules([])}
            label="All modules"
            count={data ? moduleTotal : undefined}
          />
          {MODULES.map((m) => {
            const meta = MODULE_META[m]
            return (
              <ModuleChip
                key={m}
                active={modules.includes(m)}
                onClick={() => toggleModule(m)}
                label={meta.label}
                count={data?.moduleCounts[m]}
                icon={<meta.icon />}
                dot={meta.dot}
                testId={`module-${m}`}
              />
            )
          })}
          {filtersActive && (
            <button
              type="button"
              onClick={clearFilters}
              className="ml-auto flex items-center gap-1 px-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
            >
              <XIcon className="size-3" />
              Clear filters
            </button>
          )}
        </div>
      </section>

      {error && !data && (
        <ErrorBanner
          message={errorMessage(error)}
          onRetry={() => void refresh()}
        />
      )}

      {/* Results */}
      <section className="border bg-background" aria-label="Events">
        <header className="flex items-center justify-between gap-2 border-b px-3 py-2 md:px-4">
          <div className="text-xs">
            <span
              className="font-semibold tabular"
              data-testid="activity-total"
            >
              {data ? total.toLocaleString() : "–"}
            </span>{" "}
            <span className="text-muted-foreground">
              event{total === 1 ? "" : "s"}
              {total > 0 &&
                ` · showing ${page * PAGE_SIZE + 1}–${Math.min(total, (page + 1) * PAGE_SIZE)}`}
            </span>
          </div>
          <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="size-1.5 animate-pulse bg-free" />
            Auto-refreshing
          </span>
        </header>

        {loading && !data ? (
          <div className="space-y-2 p-3">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState icon={<HistoryIcon />} title="No activity matches">
            {filtersActive
              ? "Try widening the time range or clearing filters."
              : "Events will appear here as people use the system."}
          </EmptyState>
        ) : (
          <div className={cn("transition-opacity", loading && "opacity-60")}>
            <EventTable
              items={items}
              selectedId={panelOpen ? selected?.id : undefined}
              onOpen={openEntry}
            />
          </div>
        )}

        {total > PAGE_SIZE && (
          <footer className="flex items-center justify-between border-t px-3 py-2 md:px-4">
            <span className="text-[11px] text-muted-foreground tabular">
              Page {page + 1} of {pages}
            </span>
            <div className="flex gap-1.5">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeftIcon />
                Newer
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pages - 1}
                onClick={() => setPage((p) => p + 1)}
              >
                Older
                <ChevronRightIcon />
              </Button>
            </div>
          </footer>
        )}
      </section>

      <ActivityPanel
        entry={selected}
        open={panelOpen}
        onOpenChange={setPanelOpen}
        position={index >= 0 ? { index, total: items.length } : undefined}
        onPrev={index > 0 ? () => setSelected(items[index - 1]) : undefined}
        onNext={
          index >= 0 && index < items.length - 1
            ? () => setSelected(items[index + 1])
            : undefined
        }
      />
    </div>
  )
}

function ModuleChip({
  active,
  onClick,
  label,
  count,
  icon,
  dot,
  testId,
}: {
  active: boolean
  onClick: () => void
  label: string
  count?: number
  icon?: React.ReactNode
  dot?: string
  testId?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-testid={testId}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 border px-2.5 text-xs font-medium transition-colors [&_svg]:size-3.5",
        active
          ? "border-foreground bg-foreground text-background"
          : "text-muted-foreground hover:bg-muted hover:text-foreground"
      )}
    >
      {dot && !active && <span className={cn("size-1.5", dot)} />}
      {icon && active && icon}
      {label}
      {count !== undefined && (
        <span
          className={cn(
            "text-[10px] tabular",
            active ? "text-background/70" : "text-muted-foreground/70"
          )}
        >
          {count}
        </span>
      )}
    </button>
  )
}

function EventTable({
  items,
  selectedId,
  onOpen,
}: {
  items: ActivityEntry[]
  selectedId?: number
  onOpen: (e: ActivityEntry) => void
}) {
  const groups: { key: string; label: string; entries: ActivityEntry[] }[] = []
  for (const e of items) {
    const key = dayKey(e.at)
    const last = groups.at(-1)
    if (last?.key === key) last.entries.push(e)
    else groups.push({ key, label: formatDayHeading(e.at), entries: [e] })
  }

  return (
    <div>
      {/* Column header (desktop) */}
      <div className="hidden grid-cols-[96px_minmax(0,1fr)_128px_180px_72px_20px] items-center gap-3 border-b px-4 py-2 text-[11px] font-medium text-muted-foreground lg:grid">
        <span>Time</span>
        <span>Event</span>
        <span>Module</span>
        <span>Performed by</span>
        <span>Outcome</span>
        <span />
      </div>
      {groups.map((g) => (
        <div key={g.key}>
          <div className="sticky top-12 z-10 flex items-center justify-between border-b bg-muted/60 px-3 py-1.5 text-[10px] font-medium tracking-[0.12em] text-muted-foreground uppercase backdrop-blur md:top-0 md:px-4">
            <span>{g.label}</span>
            <span className="tabular">{g.entries.length}</span>
          </div>
          <ul className="divide-y">
            {g.entries.map((e) => (
              <EventRow
                key={e.id}
                entry={e}
                selected={e.id === selectedId}
                onOpen={onOpen}
              />
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

function EventRow({
  entry: e,
  selected,
  onOpen,
}: {
  entry: ActivityEntry
  selected: boolean
  onOpen: (e: ActivityEntry) => void
}) {
  const act = ACTION_META[e.action]
  const mod = MODULE_META[e.module]
  const failed = e.outcome === "failure"
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(e)}
        data-testid="activity-row"
        data-action={e.action}
        className={cn(
          "group relative w-full px-3 py-2.5 text-left transition-colors hover:bg-muted/50 focus-visible:bg-muted focus-visible:outline-none md:px-4",
          selected &&
            "bg-muted before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-primary"
        )}
      >
        {/* Desktop */}
        <div className="hidden grid-cols-[96px_minmax(0,1fr)_128px_180px_72px_20px] items-center gap-3 lg:grid">
          <div className="leading-tight">
            <div className="font-mono text-[11px] tabular">
              {formatTime(e.at)}
            </div>
            <div className="text-[10px] text-muted-foreground">
              {formatRelative(e.at)}
            </div>
          </div>
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center border [&_svg]:size-3.5",
                failed
                  ? "border-destructive/30 bg-destructive/10 text-destructive"
                  : mod.tone
              )}
            >
              <act.icon />
            </span>
            <div className="min-w-0 leading-tight">
              <div className="truncate text-xs font-medium">{e.summary}</div>
              <div className="truncate text-[11px] text-muted-foreground">
                {act.label}
                {failed && e.message ? ` · ${e.message}` : ""}
              </div>
            </div>
          </div>
          <div>
            <ModuleBadge module={e.module} />
          </div>
          <div className="flex min-w-0 items-center gap-2">
            {e.actor ? (
              <>
                <UserAvatar
                  name={e.actor.fullName}
                  className="size-6 text-[9px]"
                />
                <div className="min-w-0 leading-tight">
                  <div className="truncate text-xs">{e.actor.fullName}</div>
                  <div className="truncate font-mono text-[10px] text-muted-foreground">
                    @{e.actor.username}
                  </div>
                </div>
              </>
            ) : (
              <span className="text-[11px] text-muted-foreground">
                {e.attemptedUsername
                  ? `Unknown · ${e.attemptedUsername}`
                  : "System"}
              </span>
            )}
          </div>
          <div>
            <OutcomeBadge outcome={e.outcome} />
          </div>
          <ChevronRightIcon className="size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
        </div>

        {/* Mobile / tablet */}
        <div className="flex items-start gap-3 lg:hidden">
          <span
            className={cn(
              "mt-0.5 flex size-7 shrink-0 items-center justify-center border [&_svg]:size-3.5",
              failed
                ? "border-destructive/30 bg-destructive/10 text-destructive"
                : mod.tone
            )}
          >
            <act.icon />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 text-xs leading-snug font-medium">
                {e.summary}
              </div>
              <time className="shrink-0 font-mono text-[10px] text-muted-foreground tabular">
                {formatTime(e.at)}
              </time>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <span className={cn("size-1.5", mod.dot)} />
                {mod.label}
              </span>
              <span>·</span>
              <span className="truncate">
                {e.actor
                  ? `@${e.actor.username}`
                  : e.attemptedUsername
                    ? `unknown: ${e.attemptedUsername}`
                    : "System"}
              </span>
              {failed && (
                <span className="font-medium text-destructive">· Failed</span>
              )}
            </div>
          </div>
        </div>
      </button>
    </li>
  )
}

function downloadCsv(items: ActivityEntry[]) {
  const esc = (v: unknown) => {
    const s = v === undefined || v === null ? "" : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const header = [
    "id",
    "timestamp",
    "module",
    "action",
    "outcome",
    "summary",
    "actor_username",
    "actor_role",
    "target_type",
    "target_id",
    "message",
    "changes",
    "details",
    "request_id",
    "session_id",
    "ip",
    "device",
  ]
  const rows = items.map((e) =>
    [
      e.id,
      e.at,
      e.module,
      e.action,
      e.outcome,
      e.summary,
      e.actor?.username ?? e.attemptedUsername ?? "",
      e.actor?.role ?? "",
      e.target?.type ?? "",
      e.target?.id ?? "",
      e.message ?? "",
      (e.changes ?? [])
        .map((c) => `${c.field}: ${c.from ?? "—"} → ${c.to ?? "—"}`)
        .join("; "),
      Object.entries(e.metadata ?? {})
        .map(([k, v]) => `${k}=${v}`)
        .join("; "),
      e.client.requestId,
      e.client.sessionId ?? "",
      e.client.ip,
      e.client.device,
    ]
      .map(esc)
      .join(",")
  )
  const blob = new Blob([[header.join(","), ...rows].join("\n")], {
    type: "text/csv;charset=utf-8",
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `activity-log-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export default ActivityLogPage
