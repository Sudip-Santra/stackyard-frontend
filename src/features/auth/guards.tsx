import { Loader2Icon, LockIcon, SearchXIcon } from "lucide-react"
import { Navigate, Outlet, useLocation } from "react-router"

import { StatusPage } from "@/components/status-page"
import { ROLE_LABEL, type Permission } from "@/lib/permissions"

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
  const { user } = useAuth()
  return (
    <StatusPage
      code="403"
      eyebrow="Restricted area"
      title="You don't have access to this page"
      description={
        <>
          Your role{user ? <> (<b className="text-foreground">{ROLE_LABEL[user.role]}</b>)</> : null}{" "}
          doesn't include this section. Ask an admin if you think it should.
        </>
      }
      focusCell="C3"
      icon={<LockIcon />}
      tone="occupied"
    />
  )
}

export function NotFound() {
  const location = useLocation()
  return (
    <StatusPage
      code="404"
      eyebrow="Location not found"
      title="This page isn't on the floor"
      description="The address may be mistyped, or the page has moved. Every storage location is accounted for — this one just doesn't exist."
      focusCell="C3"
      icon={<SearchXIcon />}
      tone="primary"
      detail={
        <code className="inline-block max-w-full truncate border bg-muted/50 px-2 py-1 font-mono text-[11px] text-muted-foreground">
          {location.pathname}
        </code>
      }
    />
  )
}
