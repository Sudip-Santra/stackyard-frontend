import {
  ArrowDownToLineIcon,
  ArrowUpFromLineIcon,
  HistoryIcon,
  MapPinIcon,
} from "lucide-react"

import { EmptyState, ErrorBanner, PageHeader } from "@/components/page-header"
import { DetailList, DetailRow } from "@/components/side-panel"
import { Skeleton } from "@/components/ui/skeleton"
import { BatteryGauge, ShuttleStatusBadge } from "@/features/shuttle/shuttle-status"
import { POLL_MS, useWarehouse } from "@/features/warehouse/warehouse-context"
import { useNow } from "@/hooks/use-media-query"
import { useResource } from "@/hooks/use-resource"
import { api, errorMessage } from "@/lib/api"
import { formatDateTime, formatRelative } from "@/lib/format"
import { TRANSFER_POINT } from "@/lib/warehouse"
import { cn } from "@/lib/utils"

export function ShuttlePage() {
  const { data, error, refresh } = useWarehouse()
  const tasks = useResource(() => api.movements(10), { pollMs: POLL_MS })
  const now = useNow(15_000)
  const shuttle = data?.shuttle

  return (
    <div className="space-y-4">
      <PageHeader
        title="Shuttle"
        description="Status of the floor shuttle that moves pallets to and from A1"
      />

      {error && !data && (
        <ErrorBanner message={errorMessage(error)} onRetry={() => void refresh()} />
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="border bg-background" aria-labelledby="sh-title">
          {!shuttle ? (
            <div className="space-y-3 p-4">
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-16" />
              <Skeleton className="h-24" />
            </div>
          ) : (
            <>
              <header className="flex items-start justify-between gap-3 border-b p-4">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center bg-foreground font-mono text-[11px] font-semibold text-background">
                    {shuttle.code.replace("SH-", "")}
                  </span>
                  <div>
                    <h2 id="sh-title" className="font-mono text-sm font-semibold" data-testid="shuttle-code">
                      {shuttle.code}
                    </h2>
                    <p className="text-[11px] text-muted-foreground">{shuttle.name}</p>
                  </div>
                </div>
                <ShuttleStatusBadge status={shuttle.status} />
              </header>

              <div className="space-y-2 p-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-[10px] font-medium tracking-[0.12em] text-muted-foreground uppercase">
                    Battery
                  </span>
                  <span className="tabular text-2xl font-semibold tracking-tight" data-testid="shuttle-battery">
                    {shuttle.battery}
                    <span className="text-sm font-normal text-muted-foreground">%</span>
                  </span>
                </div>
                <BatteryGauge value={shuttle.battery} />
              </div>

              <div className="px-4 pb-4">
                <DetailList>
                  <DetailRow label="Identifier" mono>
                    {shuttle.code}
                  </DetailRow>
                  <DetailRow label="Status">
                    <span className="capitalize">{shuttle.status}</span>
                  </DetailRow>
                  <DetailRow label="Position">
                    <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                      <MapPinIcon className="size-3 text-transfer" />
                      {shuttle.position}
                      {shuttle.position === TRANSFER_POINT && (
                        <span className="font-sans text-muted-foreground">· transfer point</span>
                      )}
                    </span>
                  </DetailRow>
                  <DetailRow label="Last update">
                    {formatDateTime(shuttle.updatedAt)}
                    <span className="ml-1.5 font-normal text-muted-foreground">
                      · {formatRelative(shuttle.updatedAt, now)}
                    </span>
                  </DetailRow>
                </DetailList>
              </div>
            </>
          )}
        </section>

        <section className="border bg-background" aria-labelledby="tasks-title">
          <header className="border-b px-4 py-2.5">
            <h2 id="tasks-title" className="text-xs font-semibold">
              Recent transfers
            </h2>
            <p className="text-[11px] text-muted-foreground">
              Every load and unload passes through A1
            </p>
          </header>
          {!tasks.data ? (
            <div className="space-y-2 p-3">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-8" />
              ))}
            </div>
          ) : tasks.data.length === 0 ? (
            <EmptyState icon={<HistoryIcon />} title="No transfers yet" />
          ) : (
            <ol className="divide-y">
              {tasks.data.map((m) => {
                const isLoad = m.type === "load"
                return (
                  <li key={m.id} className="flex items-center gap-3 px-4 py-2">
                    <span
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center border [&_svg]:size-3",
                        isLoad
                          ? "border-primary/30 bg-primary/10 text-primary"
                          : "border-border bg-muted text-muted-foreground"
                      )}
                    >
                      {isLoad ? <ArrowDownToLineIcon /> : <ArrowUpFromLineIcon />}
                    </span>
                    <span className="flex items-center gap-1.5 font-mono text-[11px] font-medium">
                      <span>{isLoad ? "A1" : m.location}</span>
                      <span className="text-muted-foreground">→</span>
                      <span>{isLoad ? m.location : "A1"}</span>
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
                      {m.palletNumber}
                    </span>
                    <time dateTime={m.at} className="tabular shrink-0 text-[11px] text-muted-foreground">
                      {formatRelative(m.at, now)}
                    </time>
                  </li>
                )
              })}
            </ol>
          )}
        </section>
      </div>
    </div>
  )
}

export default ShuttlePage
