import { ROLE_LABEL } from "@/lib/permissions"
import type { Role } from "@/lib/types"
import { cn } from "@/lib/utils"

const ROLE_STYLE: Record<Role, string> = {
  admin: "border-foreground/80 bg-foreground text-background",
  auditor: "border-primary/40 bg-primary/10 text-primary",
  technician: "border-border bg-muted text-foreground",
}

export function RoleBadge({ role, className }: { role: Role; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center border px-1.5 text-[11px] font-medium",
        ROLE_STYLE[role],
        className
      )}
    >
      {ROLE_LABEL[role]}
    </span>
  )
}

export function StatusBadge({ active }: { active: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-[11px] font-medium",
        active ? "text-free-foreground" : "text-muted-foreground"
      )}
    >
      <span className={cn("size-1.5", active ? "bg-free" : "bg-muted-foreground/50")} />
      {active ? "Active" : "Removed"}
    </span>
  )
}
