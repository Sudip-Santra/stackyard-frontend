import { useWarehouse } from "@/features/warehouse/warehouse-context"
import { useNow } from "@/hooks/use-media-query"
import { cn } from "@/lib/utils"

export function SyncIndicator({ className }: { className?: string }) {
  const { lastUpdated, error } = useWarehouse()
  const now = useNow(1000)
  const seconds = lastUpdated
    ? Math.max(0, Math.round((now - lastUpdated) / 1000))
    : undefined
  const offline = !!error

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 text-[11px] text-muted-foreground",
        className
      )}
      title="Floor state refreshes every 3 seconds"
      aria-live="polite"
    >
      <span className="relative flex size-1.5">
        {!offline && (
          <span className="absolute inline-flex size-full animate-ping bg-free opacity-60" />
        )}
        <span
          className={cn(
            "relative inline-flex size-1.5",
            offline ? "bg-destructive" : "bg-free"
          )}
        />
      </span>
      <span className="tabular">
        {offline
          ? "Offline · retrying"
          : seconds === undefined
            ? "Connecting…"
            : seconds < 2
              ? "Live · just synced"
              : `Live · ${seconds}s ago`}
      </span>
    </div>
  )
}
