import {
  ArrowDownToLineIcon,
  ArrowLeftRightIcon,
  ArrowUpFromLineIcon,
  KeyRoundIcon,
  LogInIcon,
  LogOutIcon,
  PackageIcon,
  PencilIcon,
  ShieldAlertIcon,
  TruckIcon,
  UserCheckIcon,
  UserMinusIcon,
  UserPlusIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react"

import type { ActivityAction, ActivityModule } from "@/lib/types"

export const MODULES: ActivityModule[] = ["auth", "stock", "shuttle", "users"]

export const MODULE_META: Record<
  ActivityModule,
  { label: string; icon: LucideIcon; tone: string; dot: string }
> = {
  auth: {
    label: "Authentication",
    icon: KeyRoundIcon,
    tone: "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300",
    dot: "bg-violet-500",
  },
  stock: {
    label: "Stock",
    icon: PackageIcon,
    tone: "border-primary/30 bg-primary/10 text-primary",
    dot: "bg-primary",
  },
  shuttle: {
    label: "Shuttle",
    icon: TruckIcon,
    tone: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    dot: "bg-amber-500",
  },
  users: {
    label: "Users",
    icon: UsersIcon,
    tone: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
    dot: "bg-sky-500",
  },
}

export const ACTION_META: Record<
  ActivityAction,
  { label: string; icon: LucideIcon }
> = {
  login: { label: "Signed in", icon: LogInIcon },
  login_failed: { label: "Sign-in failed", icon: LogInIcon },
  logout: { label: "Signed out", icon: LogOutIcon },
  permission_denied: { label: "Permission denied", icon: ShieldAlertIcon },
  pallet_loaded: { label: "Pallet loaded", icon: ArrowDownToLineIcon },
  load_failed: { label: "Load failed", icon: ArrowDownToLineIcon },
  pallet_unloaded: { label: "Pallet unloaded", icon: ArrowUpFromLineIcon },
  unload_failed: { label: "Unload failed", icon: ArrowUpFromLineIcon },
  shuttle_transfer: { label: "Shuttle transfer", icon: ArrowLeftRightIcon },
  user_created: { label: "User created", icon: UserPlusIcon },
  user_create_failed: { label: "User creation failed", icon: UserPlusIcon },
  user_updated: { label: "User updated", icon: PencilIcon },
  user_update_failed: { label: "User update failed", icon: PencilIcon },
  password_reset: { label: "Password reset", icon: KeyRoundIcon },
  access_removed: { label: "Access removed", icon: UserMinusIcon },
  access_restored: { label: "Access restored", icon: UserCheckIcon },
}

export type TimeRange = "1h" | "24h" | "7d" | "30d" | "all" | "custom"

export const TIME_RANGES: { value: TimeRange; label: string }[] = [
  { value: "1h", label: "Last hour" },
  { value: "24h", label: "Last 24 hours" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "all", label: "All time" },
  { value: "custom", label: "Custom range" },
]

const HOURS: Partial<Record<TimeRange, number>> = {
  "1h": 1,
  "24h": 24,
  "7d": 24 * 7,
  "30d": 24 * 30,
}

export function rangeBounds(
  range: TimeRange,
  now: number,
  custom: { from: string; to: string }
): { from?: string; to?: string } {
  if (range === "all") return {}
  if (range === "custom")
    return {
      from: custom.from ? new Date(custom.from).toISOString() : undefined,
      to: custom.to ? new Date(custom.to).toISOString() : undefined,
    }
  return { from: new Date(now - HOURS[range]! * 3_600_000).toISOString() }
}
