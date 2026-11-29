import { Loader2Icon, LockIcon } from "lucide-react"
import { Link, Navigate, Outlet, useLocation } from "react-router"

import { buttonVariants } from "@/components/ui/button"
import type { Permission } from "@/lib/permissions"

import { useAuth } from "./auth-context"

export function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === "loading") return <FullscreenLoader />
  if (status === "anonymous")
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}

export function RequirePermission({ permission }: { permission: Permission }) {
  const { can } = useAuth()
  if (!can(permission)) return <Forbidden />
  return <Outlet />
}

function FullscreenLoader() {
  return (
    <div className="flex min-h-svh items-center justify-center">
      <Loader2Icon className="size-4 animate-spin text-muted-foreground" />
    </div>
  )
}

export function Forbidden() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
      <div className="flex size-10 items-center justify-center bg-muted text-muted-foreground">
        <LockIcon className="size-4" />
      </div>
      <div>
        <h1 className="text-sm font-semibold">You don't have access to this page</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Ask an admin if you think your role should include it.
        </p>
      </div>
      <Link to="/" className={buttonVariants({ variant: "outline" })}>
        Back to warehouse map
      </Link>
    </div>
  )
}

export function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
      <div className="font-mono text-2xl font-semibold">404</div>
      <p className="text-xs text-muted-foreground">This page doesn't exist.</p>
      <Link to="/" className={buttonVariants({ variant: "outline" })}>
        Back to warehouse map
      </Link>
    </div>
  )
}
