import * as React from "react"
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  CopyIcon,
} from "lucide-react"
import { toast } from "sonner"

import { UserAvatar } from "@/components/layout/user-menu"
import {
  DetailList,
  DetailRow,
  PanelSection,
  SidePanel,
} from "@/components/side-panel"
import { Button } from "@/components/ui/button"
import { RoleBadge } from "@/features/users/user-badges"
import { formatFull, formatRelative } from "@/lib/format"
import type { ActivityEntry } from "@/lib/types"
import { cn } from "@/lib/utils"

import { ACTION_META, MODULE_META } from "./activity-meta"

interface ActivityPanelProps {
  entry?: ActivityEntry
  open: boolean
  onOpenChange: (open: boolean) => void
  position?: { index: number; total: number }
  onPrev?: () => void
  onNext?: () => void
}

const TARGET_LABEL = {
  pallet: "Pallet",
  location: "Location",
  user: "User",
  session: "Session",
} as const

export function ActivityPanel({
  entry: liveEntry,
  open,
  onOpenChange,
  position,
  onPrev,
  onNext,
}: ActivityPanelProps) {
  // Keep the last entry rendered while the panel animates closed.
  const [kept, setKept] = React.useState(liveEntry)
  if (liveEntry && liveEntry !== kept) setKept(liveEntry)
  const entry = liveEntry ?? kept

  React.useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input,textarea"))
        return
      if ((e.key === "ArrowDown" || e.key === "j") && onNext) {
        e.preventDefault()
        onNext()
      }
      if ((e.key === "ArrowUp" || e.key === "k") && onPrev) {
        e.preventDefault()
        onPrev()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onNext, onPrev])

  if (!entry) return null
  const mod = MODULE_META[entry.module]
  const act = ACTION_META[entry.action]
  const failed = entry.outcome === "failure"

  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      eyebrow={
        <span className="flex items-center gap-1.5">
          <span className={cn("size-1.5", mod.dot)} />
          {mod.label} · Event #{entry.id}
        </span>
      }
      title={act.label}
      description={formatFull(entry.at)}
      headerAside={
        position && (
          <div className="-mt-1 flex items-center">
            <span className="mr-1.5 hidden text-[11px] text-muted-foreground tabular sm:inline">
              {position.index + 1} / {position.total}
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onPrev}
              disabled={!onPrev}
              aria-label="Newer event"
              title="Newer (↑)"
            >
              <ChevronUpIcon />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onNext}
              disabled={!onNext}
              aria-label="Older event"
              title="Older (↓)"
            >
              <ChevronDownIcon />
            </Button>
          </div>
        )
      }
      footer={
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Close
        </Button>
      }
    >
      <div className="space-y-5" data-testid="activity-detail">
        {/* Hero */}
        <div className="border p-3">
          <div className="flex items-start gap-3">
            <span
              className={cn(
                "flex size-9 shrink-0 items-center justify-center border [&_svg]:size-4",
                failed
                  ? "border-destructive/30 bg-destructive/10 text-destructive"
                  : mod.tone
              )}
            >
              <act.icon />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] leading-snug font-semibold tracking-tight">
                {entry.summary}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <OutcomeBadge outcome={entry.outcome} />
                <span className="text-[11px] text-muted-foreground">
                  {formatRelative(entry.at)}
                </span>
              </div>
            </div>
          </div>
          {failed && entry.message && (
            <div className="mt-3 flex gap-2 border border-destructive/25 bg-destructive/5 px-2.5 py-2 text-destructive">
              <CircleAlertIcon className="mt-px size-3.5 shrink-0" />
              <span>{entry.message}</span>
            </div>
          )}
        </div>

        {/* Actor */}
        <PanelSection title="Performed by">
          {entry.actor ? (
            <div className="flex items-center gap-3 border px-3 py-2.5">
              <UserAvatar name={entry.actor.fullName} />
              <div className="min-w-0 flex-1 leading-tight">
                <div className="truncate font-medium">
                  {entry.actor.fullName}
                </div>
                <div className="truncate font-mono text-[11px] text-muted-foreground">
                  @{entry.actor.username} · ID {entry.actor.id}
                </div>
              </div>
              <RoleBadge role={entry.actor.role} />
            </div>
          ) : (
            <div className="border px-3 py-2.5 text-muted-foreground">
              {entry.attemptedUsername ? (
                <>
                  Unauthenticated · attempted username{" "}
                  <span className="font-mono text-foreground">
                    {entry.attemptedUsername}
                  </span>
                </>
              ) : (
                "System (seed / setup)"
              )}
            </div>
          )}
        </PanelSection>

        {/* Event */}
        <PanelSection title="Event">
          <DetailList>
            <DetailRow label="Event ID" mono>
              #{entry.id}
            </DetailRow>
            <DetailRow label="Module">
              <ModuleBadge module={entry.module} />
            </DetailRow>
            <DetailRow label="Action" mono>
              {entry.action}
            </DetailRow>
            <DetailRow label="Outcome">
              {failed ? "Failure" : "Success"}
            </DetailRow>
            <DetailRow label="Timestamp" mono>
              {entry.at}
            </DetailRow>
            {entry.target && (
              <DetailRow label={TARGET_LABEL[entry.target.type]}>
                <span className="font-mono text-[11px]">{entry.target.id}</span>
                {entry.target.label && (
                  <span className="ml-1.5 font-normal text-muted-foreground">
                    {entry.target.label}
                  </span>
                )}
              </DetailRow>
            )}
          </DetailList>
        </PanelSection>

        {/* Changes */}
        {entry.changes && entry.changes.length > 0 && (
          <PanelSection title="Changes">
            <div className="border">
              <div className="grid grid-cols-[1fr_1fr_1fr] border-b bg-muted/40 px-3 py-1.5 text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                <span>Field</span>
                <span>Before</span>
                <span>After</span>
              </div>
              <ul className="divide-y">
                {entry.changes.map((c) => (
                  <li
                    key={c.field}
                    className="grid grid-cols-[1fr_1fr_1fr] items-baseline gap-2 px-3 py-2"
                  >
                    <span className="text-muted-foreground">{c.field}</span>
                    <span
                      className={cn(
                        "min-w-0 truncate",
                        c.from === null
                          ? "text-muted-foreground/60"
                          : "text-occupied-foreground line-through decoration-occupied/40"
                      )}
                    >
                      {c.from ?? "—"}
                    </span>
                    <span className="min-w-0 truncate font-medium text-free-foreground">
                      {c.to ?? "—"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </PanelSection>
        )}

        {/* Metadata */}
        {entry.metadata && Object.keys(entry.metadata).length > 0 && (
          <PanelSection title="Details">
            <DetailList>
              {Object.entries(entry.metadata).map(([k, v]) => (
                <DetailRow key={k} label={k}>
                  <span
                    className={cn(
                      k.startsWith("Error") && "text-destructive",
                      typeof v === "string" &&
                        /^[A-Z0-9-]{2,}$|^\d{6,}$/.test(v) &&
                        "font-mono text-[11px]"
                    )}
                  >
                    {isIso(v) ? formatFull(String(v)) : String(v)}
                  </span>
                </DetailRow>
              ))}
            </DetailList>
          </PanelSection>
        )}

        {/* Client */}
        <PanelSection title="Request">
          <DetailList>
            <DetailRow label="Request ID" mono>
              {entry.client.requestId}
            </DetailRow>
            <DetailRow label="Session" mono>
              {entry.client.sessionId ?? "—"}
            </DetailRow>
            <DetailRow label="IP address" mono>
              {entry.client.ip}
            </DetailRow>
            <DetailRow label="Device">{entry.client.device}</DetailRow>
          </DetailList>
        </PanelSection>

        <RawJson entry={entry} />
      </div>
    </SidePanel>
  )
}

const isIso = (v: unknown) =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)

function RawJson({ entry }: { entry: ActivityEntry }) {
  const [copied, setCopied] = React.useState(false)
  const json = JSON.stringify(entry, null, 2)
  return (
    <details className="group border">
      <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2 text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase select-none hover:bg-muted/50 [&::-webkit-details-marker]:hidden">
        Raw event
        <ChevronDownIcon className="size-3.5 transition-transform group-open:rotate-180" />
      </summary>
      <div className="relative border-t">
        <Button
          variant="outline"
          size="xs"
          className="absolute top-2 right-2"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(json)
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            } catch {
              toast.error("Couldn't copy to clipboard")
            }
          }}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
          {copied ? "Copied" : "Copy"}
        </Button>
        <pre className="max-h-72 scrollbar-thin overflow-auto bg-muted/30 p-3 font-mono text-[10.5px] leading-relaxed">
          {json}
        </pre>
      </div>
    </details>
  )
}

export function OutcomeBadge({
  outcome,
  compact,
}: {
  outcome: ActivityEntry["outcome"]
  compact?: boolean
}) {
  const failed = outcome === "failure"
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1 border px-1.5 text-[11px] font-medium",
        failed
          ? "border-destructive/30 bg-destructive/5 text-destructive"
          : "border-free/30 bg-free/5 text-free-foreground"
      )}
    >
      {failed ? (
        <CircleAlertIcon className="size-3" />
      ) : (
        <CircleCheckIcon className="size-3" />
      )}
      {!compact && (failed ? "Failed" : "Success")}
    </span>
  )
}

export function ModuleBadge({
  module,
  className,
}: {
  module: ActivityEntry["module"]
  className?: string
}) {
  const m = MODULE_META[module]
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1 border px-1.5 text-[11px] font-medium whitespace-nowrap [&_svg]:size-3",
        m.tone,
        className
      )}
    >
      <m.icon />
      {m.label}
    </span>
  )
}
