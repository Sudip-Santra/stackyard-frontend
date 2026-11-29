import * as React from "react"
import { ArrowRightIcon, EyeIcon, EyeOffIcon, Loader2Icon } from "lucide-react"
import { Navigate, useLocation, useNavigate } from "react-router"

import { Brand } from "@/components/layout/brand"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/features/auth/auth-context"
import { errorMessage } from "@/lib/api"
import type { Role } from "@/lib/types"
import { ROLE_LABEL } from "@/lib/permissions"
import { ALL_LOCATIONS, TRANSFER_POINT } from "@/lib/warehouse"
import { cn } from "@/lib/utils"

/** Demo usernames from the brief; passwords are supplied separately. */
const DEMO_ACCOUNTS: { username: string; role: Role }[] = [
  { username: "demo_admin", role: "admin" },
  { username: "demo_auditor", role: "auditor" },
  { username: "demo_technician", role: "technician" },
]

export function LoginPage() {
  const { status, signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? "/"

  const [username, setUsername] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [show, setShow] = React.useState(false)
  const [error, setError] = React.useState<string>()
  const [pending, setPending] = React.useState(false)

  if (status === "authenticated") return <Navigate to={from} replace />

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) {
      setError("Enter your username and password.")
      return
    }
    setPending(true)
    setError(undefined)
    try {
      await signIn(username, password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="grid min-h-svh bg-background lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-primary text-white lg:flex lg:flex-col lg:px-8 lg:pt-7 lg:pb-12 xl:px-10 xl:pt-8 xl:pb-14">
        {/* blueprint grid + depth */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
            backgroundSize: "40px 40px",
            maskImage:
              "radial-gradient(ellipse at 50% 40%, #000 30%, transparent 75%)",
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-white/[0.04]"
        />

        <Brand inverted className="relative" />

        {/* bottom padding offsets the occupancy chip hanging below the card */}
        <div className="relative flex flex-1 items-center justify-center pt-10 pb-[calc(2.5rem+32px)]">
          <FloorIllustration />
        </div>

        <div className="relative max-w-lg">
          <h2 className="text-2xl leading-tight font-semibold tracking-tight xl:text-[28px]">
            Every pallet, every location,
            <br />
            at a glance.
          </h2>
          <p className="mt-3 max-w-md text-[13px]/relaxed text-white/70">
            Load and unload through transfer point A1, inspect occupancy live,
            and keep the floor in sync across every session.
          </p>
        </div>
      </aside>

      <main className="relative flex flex-col px-5 py-8 sm:px-10">
        <div className="lg:hidden">
          <Brand />
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[340px]">
            <div className="mb-1 text-[10px] font-medium tracking-[0.14em] text-primary uppercase">
              Welcome back
            </div>
            <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
            <p className="mt-1 text-xs text-muted-foreground">
              Use your warehouse account to continue.
            </p>

            <form onSubmit={submit} noValidate className="mt-6 space-y-4">
              {error && (
                <div
                  role="alert"
                  className="border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"
                >
                  {error}
                </div>
              )}
              <Field>
                <FieldLabel htmlFor="username">Username</FieldLabel>
                <Input
                  id="username"
                  name="username"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  autoFocus
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="h-9"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="password">Password</FieldLabel>
                <div className="flex">
                  <Input
                    id="password"
                    name="password"
                    type={show ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-9"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-lg"
                    className="-ml-px shrink-0"
                    onClick={() => setShow((s) => !s)}
                    aria-label={show ? "Hide password" : "Show password"}
                  >
                    {show ? <EyeOffIcon /> : <EyeIcon />}
                  </Button>
                </div>
              </Field>
              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={pending}
              >
                {pending ? <Loader2Icon className="animate-spin" /> : null}
                {pending ? "Signing in…" : "Sign in"}
                {!pending && <ArrowRightIcon data-icon="inline-end" />}
              </Button>
            </form>

            <div className="mt-8">
              <div className="mb-2 flex items-center gap-2 text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                <span className="h-px flex-1 bg-border" />
                Demo accounts
                <span className="h-px flex-1 bg-border" />
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {DEMO_ACCOUNTS.map((a) => (
                  <button
                    key={a.username}
                    type="button"
                    onClick={() => {
                      // Fills the username only; passwords are never in the client.
                      setUsername(a.username)
                      setError(undefined)
                      document.getElementById("password")?.focus()
                    }}
                    className={cn(
                      "border px-2 py-1.5 text-left transition-colors hover:bg-muted",
                      username === a.username && "border-primary bg-primary/5"
                    )}
                  >
                    <span className="block text-[11px] font-medium">
                      {ROLE_LABEL[a.role]}
                    </span>
                    <span className="block truncate font-mono text-[10px] text-muted-foreground">
                      {a.username}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
        <p className="text-center text-[11px] text-muted-foreground lg:text-right">
          Need an account? Ask your warehouse admin.
        </p>
      </main>
    </div>
  )
}

const OCCUPIED_DEMO = new Set([
  "B1",
  "D1",
  "A2",
  "C2",
  "E2",
  "B3",
  "D3",
  "A4",
  "C4",
  "E4",
  "B5",
])

const WHITE_HATCH = {
  backgroundImage:
    "repeating-linear-gradient(135deg, rgb(255 255 255 / 0.22) 0 6px, transparent 6px 12px)",
}

function FloorIllustration() {
  return (
    <div className="relative w-full max-w-[min(380px,44svh)]" aria-hidden>
      <div className="border border-white/20 bg-white/[0.06] p-4 shadow-2xl shadow-black/20 backdrop-blur-sm">
        <div className="mb-3 flex items-center justify-between text-[10px] tracking-[0.14em] text-white/70 uppercase">
          <span>Floor plan</span>
          <span className="flex items-center gap-1.5 tracking-normal normal-case">
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping bg-white opacity-70" />
              <span className="relative inline-flex size-1.5 bg-white" />
            </span>
            Live
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {ALL_LOCATIONS.map((code, i) => {
            const transfer = code === TRANSFER_POINT
            const occupied = OCCUPIED_DEMO.has(code)
            return (
              <span
                key={code}
                style={{
                  animationDelay: `${i * 30}ms`,
                  ...(transfer ? WHITE_HATCH : {}),
                }}
                className={cn(
                  "flex aspect-square animate-in flex-col justify-between p-1.5 font-mono text-[10px] font-semibold duration-500 fill-mode-both zoom-in-90 fade-in",
                  transfer && "border border-dashed border-white/60 text-white",
                  !transfer &&
                    occupied &&
                    "border border-[oklch(0.72_0.2_25)] bg-[oklch(0.62_0.21_25)] text-white shadow-sm shadow-black/20",
                  !transfer &&
                    !occupied &&
                    "border border-[oklch(0.85_0.18_150/0.85)] bg-[oklch(0.8_0.18_150/0.22)] text-white"
                )}
              >
                {code}
                <span
                  className={cn(
                    "h-[3px] w-3",
                    occupied ? "bg-white/75" : "bg-[oklch(0.88_0.17_150/0.8)]",
                    transfer && "hidden"
                  )}
                />
              </span>
            )
          })}
        </div>
        <div className="mt-3 flex items-center gap-4 text-[10px] text-white/75">
          <span className="flex items-center gap-1.5">
            <span className="size-2 border border-[oklch(0.85_0.18_150)] bg-[oklch(0.8_0.18_150/0.35)]" />
            Available
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 bg-[oklch(0.62_0.21_25)]" />
            Occupied
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="size-2 border border-dashed border-white/70"
              style={WHITE_HATCH}
            />
            Transfer A1
          </span>
        </div>
      </div>

      {/* floating chips */}
      <div className="absolute top-[42%] -right-14 flex animate-in items-center gap-2 bg-white px-3 py-2 text-foreground shadow-xl shadow-black/25 delay-500 duration-700 fill-mode-both fade-in slide-in-from-bottom-2">
        <span className="flex size-7 items-center justify-center bg-primary/10 font-mono text-[9px] font-semibold text-primary">
          SH
        </span>
        <div className="leading-tight">
          <div className="text-[10px] text-muted-foreground">Shuttle SH-01</div>
          <div className="text-xs font-semibold">Idle · 82%</div>
        </div>
      </div>
      <div className="absolute -right-10 -bottom-8 animate-in bg-white px-3 py-2 text-foreground shadow-xl shadow-black/25 delay-700 duration-700 fill-mode-both fade-in slide-in-from-bottom-2">
        <div className="text-[10px] text-muted-foreground">Occupancy</div>
        <div className="flex items-baseline gap-1">
          <span className="text-sm font-semibold tabular">11</span>
          <span className="text-[10px] text-muted-foreground">
            / 24 occupied
          </span>
        </div>
        <div className="mt-1.5 h-1 w-28 bg-muted">
          <div className="h-full w-[46%] bg-occupied" />
        </div>
      </div>
    </div>
  )
}

export default LoginPage
