import {
  CheckIcon,
  LogOutIcon,
  MonitorIcon,
  MoonIcon,
  SunIcon,
  ChevronsUpDownIcon,
} from "lucide-react"
import { useNavigate } from "react-router"

import { useTheme } from "@/components/theme-provider"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuth } from "@/features/auth/auth-context"
import { initials } from "@/lib/format"
import { ROLE_LABEL } from "@/lib/permissions"
import { cn } from "@/lib/utils"

const THEMES = [
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
  { value: "system", label: "System", icon: MonitorIcon },
] as const

export function UserAvatar({
  name,
  className,
}: {
  name: string
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-7 shrink-0 items-center justify-center bg-foreground text-[10px] font-semibold text-background",
        className
      )}
    >
      {initials(name)}
    </span>
  )
}

export function UserMenu({ compact = false }: { compact?: boolean }) {
  const { user, signOut } = useAuth()
  const { theme, setTheme } = useTheme()
  const navigate = useNavigate()
  if (!user) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-testid="user-menu"
        className={cn(
          "flex items-center gap-2.5 text-left outline-none focus-visible:ring-1 focus-visible:ring-ring",
          compact ? "p-0.5" : "w-full p-2 hover:bg-muted"
        )}
      >
        <UserAvatar name={user.fullName} />
        {!compact && (
          <>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-xs font-medium">
                {user.fullName}
              </span>
              <span className="block truncate text-[11px] text-muted-foreground">
                {ROLE_LABEL[user.role]} · {user.username}
              </span>
            </span>
            <ChevronsUpDownIcon className="size-3.5 text-muted-foreground" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={compact ? "end" : "start"}
        side={compact ? "bottom" : "top"}
        className="w-56"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <div className="text-xs font-medium text-foreground">
              {user.fullName}
            </div>
            <div className="text-[11px] font-normal">
              {ROLE_LABEL[user.role]} · {user.username}
            </div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Theme</DropdownMenuLabel>
          {THEMES.map(({ value, label, icon: Icon }) => (
            <DropdownMenuItem key={value} onClick={() => setTheme(value)}>
              <Icon />
              {label}
              {theme === value && <CheckIcon className="ml-auto" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          data-testid="sign-out"
          onClick={async () => {
            await signOut()
            navigate("/login", { replace: true })
          }}
        >
          <LogOutIcon />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
