import {
  BatteryMediumIcon,
  ChartColumnIcon,
  Grid3x3Icon,
  ScrollTextIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react"
import { NavLink, Outlet } from "react-router"

import { useAuth } from "@/features/auth/auth-context"
import { WarehouseProvider } from "@/features/warehouse/warehouse-context"
import type { Permission } from "@/lib/permissions"
import { cn } from "@/lib/utils"

import { Brand, BrandMark } from "./brand"
import { SyncIndicator } from "./sync-indicator"
import { UserMenu } from "./user-menu"

interface NavItem {
  to: string
  label: string
  short: string
  icon: LucideIcon
  permission?: Permission
}

const NAV: NavItem[] = [
  { to: "/", label: "Warehouse map", short: "Map", icon: Grid3x3Icon },
  {
    to: "/dashboard",
    label: "Dashboard",
    short: "Dashboard",
    icon: ChartColumnIcon,
    permission: "dashboard:view",
  },
  { to: "/shuttle", label: "Shuttle", short: "Shuttle", icon: BatteryMediumIcon },
  {
    to: "/activity",
    label: "Activity log",
    short: "Activity",
    icon: ScrollTextIcon,
    permission: "activity:view",
  },
  {
    to: "/users",
    label: "Users",
    short: "Users",
    icon: UsersIcon,
    permission: "users:manage",
  },
]

export function AppShell() {
  const { can } = useAuth()
  const items = NAV.filter((n) => !n.permission || can(n.permission))

  return (
    <WarehouseProvider>
      <div className="flex min-h-svh bg-muted/30">
        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-svh w-56 shrink-0 flex-col border-r bg-background md:flex">
          <div className="flex h-14 items-center border-b px-4">
            <Brand />
          </div>
          <nav className="flex flex-1 flex-col gap-0.5 p-2" aria-label="Main">
            <div className="px-2 pt-2 pb-1.5 text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
              Operations
            </div>
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  cn(
                    "group relative flex h-8 items-center gap-2.5 px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                    isActive &&
                      "bg-muted text-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:bg-primary"
                  )
                }
              >
                <item.icon className="size-4" />
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="border-t px-4 py-2.5">
            <SyncIndicator />
          </div>
          <div className="border-t p-2">
            <UserMenu />
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile top bar */}
          <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b bg-background/90 px-4 backdrop-blur md:hidden">
            <div className="flex items-center gap-2">
              <BrandMark className="size-6 p-[5px]" />
              <span className="text-[13px] font-semibold tracking-tight">
                Stackyard
              </span>
            </div>
            <div className="flex items-center gap-3">
              <SyncIndicator />
              <UserMenu compact />
            </div>
          </header>

          <main className="w-full flex-1 p-4 pb-[calc(3.5rem+1rem+env(safe-area-inset-bottom))] md:pb-4">
            <Outlet />
          </main>
        </div>

        {/* Mobile tab bar */}
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-40 grid border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
          style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}
        >
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                cn(
                  "relative flex h-14 flex-col items-center justify-center gap-1 text-[10px] font-medium text-muted-foreground transition-colors",
                  isActive &&
                    "text-foreground before:absolute before:inset-x-5 before:top-0 before:h-0.5 before:bg-primary"
                )
              }
            >
              <item.icon className="size-4" />
              {item.short}
            </NavLink>
          ))}
        </nav>
      </div>
    </WarehouseProvider>
  )
}
