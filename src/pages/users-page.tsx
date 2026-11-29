import * as React from "react"
import {
  ChevronRightIcon,
  EllipsisIcon,
  EyeIcon,
  KeyRoundIcon,
  PencilIcon,
  SearchIcon,
  UserCheckIcon,
  UserMinusIcon,
  UserPlusIcon,
  UsersIcon,
} from "lucide-react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { UserAvatar } from "@/components/layout/user-menu"
import { EmptyState, ErrorBanner, PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
import { useAuth } from "@/features/auth/auth-context"
import { RoleBadge, StatusBadge } from "@/features/users/user-badges"
import { UserPanel, type UserPanelMode } from "@/features/users/user-panel"
import { useResource } from "@/hooks/use-resource"
import { api, errorMessage } from "@/lib/api"
import { formatRelative } from "@/lib/format"
import { ROLE_LABEL } from "@/lib/permissions"
import type { User } from "@/lib/types"
import { cn } from "@/lib/utils"

type Filter = "all" | "active" | "removed"

export function UsersPage() {
  const { user: me } = useAuth()
  const users = useResource(api.users)
  const [query, setQuery] = React.useState("")
  const [filter, setFilter] = React.useState<Filter>("all")

  const [panelOpen, setPanelOpen] = React.useState(false)
  const [mode, setMode] = React.useState<UserPanelMode>("view")
  const [selectedId, setSelectedId] = React.useState<number>()
  const [accessTarget, setAccessTarget] = React.useState<User | null>(null)
  const [accessOpen, setAccessOpen] = React.useState(false)
  const askToggleAccess = (u: User) => {
    setAccessTarget(u)
    setAccessOpen(true)
  }

  const all = React.useMemo(() => users.data ?? [], [users.data])
  const selected = all.find((u) => u.id === selectedId)

  const rows = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    return all
      .filter((u) => (filter === "all" ? true : filter === "active" ? u.isActive : !u.isActive))
      .filter((u) => !q || u.fullName.toLowerCase().includes(q) || u.username.includes(q) || u.role.includes(q))
      .sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.fullName.localeCompare(b.fullName))
  }, [all, query, filter])

  const counts = {
    all: all.length,
    active: all.filter((u) => u.isActive).length,
    removed: all.filter((u) => !u.isActive).length,
  }

  const open = (u: User | undefined, m: UserPanelMode) => {
    setSelectedId(u?.id)
    setMode(m)
    setPanelOpen(true)
  }

  const toggleAccess = async () => {
    if (!accessTarget) return
    const next = !accessTarget.isActive
    try {
      await api.setAccess(accessTarget.id, next)
      toast.success(next ? "Access restored" : "Access removed", {
        description: next
          ? `${accessTarget.fullName} can sign in again.`
          : `${accessTarget.fullName} has been signed out and can no longer sign in.`,
      })
    } catch (err) {
      toast.error("Couldn't update access", { description: errorMessage(err) })
      throw err
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Users"
        description="Create accounts, assign roles and manage access"
        actions={
          <Button onClick={() => open(undefined, "create")} data-testid="add-user">
            <UserPlusIcon />
            Add user
          </Button>
        }
      />

      {users.error && !users.data && (
        <ErrorBanner message={errorMessage(users.error)} onRetry={() => void users.refresh()} />
      )}

      <section className="border bg-background">
        <div className="flex flex-col gap-2 border-b p-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex border" role="tablist" aria-label="Filter users">
            {(["all", "active", "removed"] as Filter[]).map((f) => (
              <button
                key={f}
                role="tab"
                aria-selected={filter === f}
                onClick={() => setFilter(f)}
                className={cn(
                  "flex h-7 flex-1 items-center justify-center gap-1.5 border-r px-3 text-xs font-medium capitalize transition-colors last:border-r-0 sm:flex-none",
                  filter === f ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {f}
                <span className={cn("tabular text-[10px]", filter === f ? "text-background/70" : "text-muted-foreground/70")}>
                  {counts[f]}
                </span>
              </button>
            ))}
          </div>
          <div className="relative sm:w-64">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, username, role"
              aria-label="Search users"
              className="h-7 pl-7"
            />
          </div>
        </div>

        {!users.data ? (
          <div className="space-y-2 p-3">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon={<UsersIcon />} title="No users found">
            {query ? "Try another search." : "Nothing in this view."}
          </EmptyState>
        ) : (
          <>
            {/* Desktop table */}
            <Table className="hidden md:table">
              <TableHeader>
                <TableRow className="text-[11px] hover:bg-transparent">
                  <TableHead className="pl-4">User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last sign-in</TableHead>
                  <TableHead className="w-12 pr-4" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((u) => (
                  <TableRow
                    key={u.id}
                    className={cn("cursor-pointer", !u.isActive && "text-muted-foreground")}
                    onClick={() => open(u, "view")}
                    data-username={u.username}
                  >
                    <TableCell className="pl-4">
                      <div className="flex items-center gap-2.5">
                        <UserAvatar name={u.fullName} className={cn(!u.isActive && "opacity-40")} />
                        <div className="leading-tight">
                          <div className="font-medium text-foreground">
                            {u.fullName}
                            {u.id === me?.id && (
                              <span className="ml-1.5 text-[10px] font-normal text-muted-foreground">(you)</span>
                            )}
                          </div>
                          <div className="font-mono text-[11px] text-muted-foreground">@{u.username}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <RoleBadge role={u.role} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge active={u.isActive} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {u.lastLoginAt ? formatRelative(u.lastLoginAt) : "Never"}
                    </TableCell>
                    <TableCell className="pr-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <RowActions
                        user={u}
                        isSelf={u.id === me?.id}
                        onOpen={open}
                        onToggleAccess={askToggleAccess}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {/* Mobile list */}
            <ul className="divide-y md:hidden">
              {rows.map((u) => (
                <li key={u.id}>
                  <button
                    type="button"
                    onClick={() => open(u, "view")}
                    className="flex w-full items-center gap-3 px-3 py-2.5 text-left active:bg-muted"
                  >
                    <UserAvatar name={u.fullName} className={cn(!u.isActive && "opacity-40")} />
                    <span className="min-w-0 flex-1">
                      <span className={cn("block truncate text-xs font-medium", !u.isActive && "text-muted-foreground")}>
                        {u.fullName}
                        {u.id === me?.id && <span className="ml-1 text-[10px] font-normal text-muted-foreground">(you)</span>}
                      </span>
                      <span className="flex items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="truncate font-mono">@{u.username}</span>
                        {!u.isActive && <StatusBadge active={false} />}
                      </span>
                    </span>
                    <RoleBadge role={u.role} />
                    <ChevronRightIcon className="size-3.5 text-muted-foreground" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <UserPanel
        open={panelOpen}
        onOpenChange={setPanelOpen}
        mode={mode}
        onModeChange={setMode}
        user={selected}
        currentUserId={me?.id}
        onCreated={(u) => {
          setSelectedId(u.id)
          setMode("view")
        }}
        onToggleAccess={askToggleAccess}
      />

      <ConfirmDialog
        open={accessOpen}
        onOpenChange={setAccessOpen}
        tone={accessTarget?.isActive ? "destructive" : "default"}
        icon={accessTarget?.isActive ? <UserMinusIcon /> : <UserCheckIcon />}
        title={accessTarget?.isActive ? `Remove access for ${accessTarget?.fullName}?` : `Restore access for ${accessTarget?.fullName}?`}
        description={
          accessTarget?.isActive
            ? "They'll be signed out everywhere and won't be able to sign in. Their history is kept, and you can restore access later."
            : `They'll be able to sign in again as ${accessTarget ? ROLE_LABEL[accessTarget.role] : ""}.`
        }
        confirmLabel={accessTarget?.isActive ? "Remove access" : "Restore access"}
        onConfirm={toggleAccess}
      />
    </div>
  )
}

function RowActions({
  user,
  isSelf,
  onOpen,
  onToggleAccess,
}: {
  user: User
  isSelf: boolean
  onOpen: (u: User, m: UserPanelMode) => void
  onToggleAccess: (u: User) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${user.username}`} />}
      >
        <EllipsisIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onClick={() => onOpen(user, "view")}>
          <EyeIcon /> View
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onOpen(user, "edit")}>
          <PencilIcon /> Edit
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onOpen(user, "password")}>
          <KeyRoundIcon /> Reset password
        </DropdownMenuItem>
        {!isSelf && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant={user.isActive ? "destructive" : "default"}
              onClick={() => onToggleAccess(user)}
            >
              {user.isActive ? <UserMinusIcon /> : <UserCheckIcon />}
              {user.isActive ? "Remove access" : "Restore access"}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default UsersPage
