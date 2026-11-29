import * as React from "react"
import {
  DicesIcon,
  EyeIcon,
  EyeOffIcon,
  KeyRoundIcon,
  Loader2Icon,
  PencilIcon,
  UserMinusIcon,
  UserPlusIcon,
  UserCheckIcon,
} from "lucide-react"
import { toast } from "sonner"

import {
  DetailList,
  DetailRow,
  PanelSection,
  SidePanel,
} from "@/components/side-panel"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { UserAvatar } from "@/components/layout/user-menu"
import { ApiError, api, errorMessage } from "@/lib/api"
import { formatDateTime, formatRelative } from "@/lib/format"
import { ASSIGNABLE_ROLES, ROLE_DESCRIPTION, ROLE_LABEL } from "@/lib/permissions"
import type { Role, User, UserInput } from "@/lib/types"
import {
  hasErrors,
  validatePassword,
  validateUser,
  type FieldErrors,
} from "@/lib/validation"
import { cn } from "@/lib/utils"

import { RoleBadge, StatusBadge } from "./user-badges"

export type UserPanelMode = "view" | "create" | "edit" | "password"

interface UserPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: UserPanelMode
  onModeChange: (mode: UserPanelMode) => void
  user?: User
  currentUserId?: number
  onCreated: (user: User) => void
  onToggleAccess: (user: User) => void
}

export function UserPanel(props: UserPanelProps) {
  const { open, onOpenChange, mode, user } = props
  const [pending, setPending] = React.useState(false)

  const titles: Record<UserPanelMode, { eyebrow?: string; title: string; description?: string }> = {
    view: { eyebrow: "User", title: user?.fullName ?? "User", description: user ? `@${user.username}` : undefined },
    create: { title: "Add New User", description: "They can sign in right away with this password." },
    edit: { title: "Edit User", description: user ? `${user.fullName} · @${user.username}` : undefined },
    password: { title: "Reset Password", description: user ? `For @${user.username}. Their active sessions will be signed out.` : undefined },
  }
  const t = titles[mode]

  return (
    <SidePanel
      open={open}
      onOpenChange={(o) => !pending && onOpenChange(o)}
      eyebrow={t.eyebrow}
      title={t.title}
      description={t.description}
      footer={<PanelFooter {...props} pending={pending} />}
    >
      {mode === "view" && user && <UserView user={user} />}
      {mode === "create" && (
        <CreateUserForm onPending={setPending} onCreated={props.onCreated} />
      )}
      {mode === "edit" && user && (
        <EditUserForm
          user={user}
          isSelf={user.id === props.currentUserId}
          onPending={setPending}
          onDone={() => props.onModeChange("view")}
        />
      )}
      {mode === "password" && user && (
        <PasswordForm user={user} onPending={setPending} onDone={() => props.onModeChange("view")} />
      )}
    </SidePanel>
  )
}

function PanelFooter({
  mode,
  user,
  currentUserId,
  onModeChange,
  onOpenChange,
  onToggleAccess,
  pending,
}: UserPanelProps & { pending: boolean }) {
  if (mode === "view" && user) {
    const isSelf = user.id === currentUserId
    return (
      <div className="flex w-full flex-wrap items-center justify-between gap-2">
        {!isSelf ? (
          <Button
            variant={user.isActive ? "destructive" : "outline"}
            onClick={() => onToggleAccess(user)}
            data-testid="toggle-access"
          >
            {user.isActive ? <UserMinusIcon /> : <UserCheckIcon />}
            {user.isActive ? "Remove access" : "Restore access"}
          </Button>
        ) : (
          <span className="text-[11px] text-muted-foreground">This is you</span>
        )}
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => onModeChange("password")}>
            <KeyRoundIcon />
            Password
          </Button>
          <Button onClick={() => onModeChange("edit")} data-testid="edit-user">
            <PencilIcon />
            Edit
          </Button>
        </div>
      </div>
    )
  }
  const formId = mode === "create" ? "user-create-form" : mode === "edit" ? "user-edit-form" : "user-password-form"
  const submitLabel = mode === "create" ? "Create user" : mode === "edit" ? "Save changes" : "Set password"
  return (
    <>
      <Button
        variant="outline"
        disabled={pending}
        onClick={() => (mode === "create" ? onOpenChange(false) : onModeChange("view"))}
      >
        Cancel
      </Button>
      <Button type="submit" form={formId} disabled={pending} data-testid="submit-user">
        {pending && <Loader2Icon className="animate-spin" />}
        {!pending && mode === "create" && <UserPlusIcon />}
        {submitLabel}
      </Button>
    </>
  )
}

/* ------------------------------------------------------------------ */

function UserView({ user }: { user: User }) {
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 border p-3">
        <UserAvatar name={user.fullName} className="size-10 text-xs" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold tracking-tight">{user.fullName}</div>
          <div className="truncate font-mono text-[11px] text-muted-foreground">@{user.username}</div>
        </div>
        <StatusBadge active={user.isActive} />
      </div>
      <PanelSection title="Access">
        <DetailList>
          <DetailRow label="Role">
            <RoleBadge role={user.role} />
          </DetailRow>
          <DetailRow label="Can">
            <span className="font-normal">{ROLE_DESCRIPTION[user.role]}</span>
          </DetailRow>
          <DetailRow label="Status">{user.isActive ? "Active" : "Access removed"}</DetailRow>
        </DetailList>
      </PanelSection>
      <PanelSection title="Activity">
        <DetailList>
          <DetailRow label="Last sign-in">
            {user.lastLoginAt ? formatRelative(user.lastLoginAt) : "Never"}
          </DetailRow>
          <DetailRow label="Created">{formatDateTime(user.createdAt)}</DetailRow>
        </DetailList>
      </PanelSection>
    </div>
  )
}

/* ------------------------------------------------------------------ */

function RolePicker({
  value,
  onChange,
  disabled,
  invalid,
}: {
  value: Role | ""
  onChange: (r: Role) => void
  disabled?: boolean
  invalid?: boolean
}) {
  return (
    <div role="radiogroup" aria-label="Role" className="grid gap-1.5">
      {ASSIGNABLE_ROLES.map((r) => {
        const active = value === r
        return (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            data-role={r}
            onClick={() => onChange(r)}
            className={cn(
              "flex items-start gap-2.5 border px-3 py-2 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
              active ? "border-primary bg-primary/[0.06]" : "hover:bg-muted/60",
              invalid && !active && "border-destructive/50"
            )}
          >
            <span
              aria-hidden
              className={cn(
                "mt-0.5 flex size-3.5 shrink-0 items-center justify-center border",
                active ? "border-primary" : "border-input"
              )}
            >
              {active && <span className="size-1.5 bg-primary" />}
            </span>
            <span>
              <span className="block text-xs font-medium">{ROLE_LABEL[r]}</span>
              <span className="block text-[11px] text-muted-foreground">{ROLE_DESCRIPTION[r]}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

function generatePassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789-_!@#"
  const bytes = crypto.getRandomValues(new Uint32Array(16))
  return Array.from(bytes, (b) => chars[b % chars.length]).join("")
}

function PasswordInput({
  id,
  value,
  onChange,
  invalid,
}: {
  id: string
  value: string
  onChange: (v: string) => void
  invalid?: boolean
}) {
  const [show, setShow] = React.useState(false)
  return (
    <div className="flex">
      <Input
        id={id}
        type={show ? "text" : "password"}
        autoComplete="new-password"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={invalid}
        className="font-mono"
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="-ml-px shrink-0"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
      >
        {show ? <EyeOffIcon /> : <EyeIcon />}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="-ml-px shrink-0"
        onClick={() => {
          onChange(generatePassword())
          setShow(true)
        }}
        aria-label="Generate password"
        title="Generate"
      >
        <DicesIcon />
      </Button>
    </div>
  )
}

function FormAlert({ message }: { message?: string }) {
  if (!message) return null
  return (
    <div role="alert" className="border border-destructive/30 bg-destructive/5 px-3 py-2 text-destructive">
      {message}
    </div>
  )
}

function CreateUserForm({
  onPending,
  onCreated,
}: {
  onPending: (p: boolean) => void
  onCreated: (u: User) => void
}) {
  const [draft, setDraft] = React.useState<{ username: string; fullName: string; role: Role | ""; password: string }>({
    username: "",
    fullName: "",
    role: "",
    password: "",
  })
  const [errors, setErrors] = React.useState<FieldErrors<UserInput>>({})
  const [formError, setFormError] = React.useState<string>()

  const set = <K extends keyof typeof draft>(k: K, v: (typeof draft)[K]) => {
    setDraft((d) => ({ ...d, [k]: v }))
    setErrors((e) => ({ ...e, [k]: undefined }))
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const input = { ...draft, role: draft.role || undefined } as Partial<UserInput>
    const v = validateUser(input, true)
    setErrors(v)
    setFormError(undefined)
    if (hasErrors(v)) return
    onPending(true)
    try {
      const user = await api.createUser(input as UserInput)
      toast.success(`${user.fullName} added`, { description: `${ROLE_LABEL[user.role]} · @${user.username}` })
      onCreated(user)
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) setErrors(err.fieldErrors)
      setFormError(errorMessage(err))
    } finally {
      onPending(false)
    }
  }

  return (
    <form id="user-create-form" noValidate onSubmit={submit} className="space-y-4">
      <FormAlert message={formError} />
      <Field data-invalid={!!errors.fullName}>
        <FieldLabel htmlFor="u-fullname">Full name</FieldLabel>
        <Input id="u-fullname" autoFocus value={draft.fullName} onChange={(e) => set("fullName", e.target.value)} aria-invalid={!!errors.fullName} />
        <FieldError>{errors.fullName}</FieldError>
      </Field>
      <Field data-invalid={!!errors.username}>
        <FieldLabel htmlFor="u-username">Username</FieldLabel>
        <Input
          id="u-username"
          autoComplete="off"
          value={draft.username}
          onChange={(e) => set("username", e.target.value.toLowerCase())}
          aria-invalid={!!errors.username}
          className="font-mono"
          placeholder="e.g. a.patel"
        />
        <FieldError>{errors.username}</FieldError>
      </Field>
      <Field data-invalid={!!errors.role}>
        <FieldLabel>Role</FieldLabel>
        <RolePicker value={draft.role} onChange={(r) => set("role", r)} invalid={!!errors.role} />
        <FieldError>{errors.role}</FieldError>
      </Field>
      <Field data-invalid={!!errors.password}>
        <FieldLabel htmlFor="u-password">Initial password</FieldLabel>
        <PasswordInput id="u-password" value={draft.password} onChange={(v) => set("password", v)} invalid={!!errors.password} />
        {errors.password ? (
          <FieldError>{errors.password}</FieldError>
        ) : (
          <FieldDescription>12–128 characters, no spaces. Share it with the user securely.</FieldDescription>
        )}
      </Field>
    </form>
  )
}

function EditUserForm({
  user,
  isSelf,
  onPending,
  onDone,
}: {
  user: User
  isSelf: boolean
  onPending: (p: boolean) => void
  onDone: () => void
}) {
  const [fullName, setFullName] = React.useState(user.fullName)
  const [role, setRole] = React.useState<Role>(user.role)
  const [errors, setErrors] = React.useState<FieldErrors<UserInput>>({})
  const [formError, setFormError] = React.useState<string>()

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const v = validateUser({ fullName, role }, false)
    setErrors(v)
    setFormError(undefined)
    if (hasErrors(v)) return
    onPending(true)
    try {
      await api.updateUser(user.id, { fullName, role, isActive: user.isActive })
      toast.success("Changes saved")
      onDone()
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) setErrors(err.fieldErrors)
      setFormError(errorMessage(err))
    } finally {
      onPending(false)
    }
  }

  return (
    <form id="user-edit-form" noValidate onSubmit={submit} className="space-y-4">
      <FormAlert message={formError} />
      <Field>
        <FieldLabel htmlFor="ue-username">Username</FieldLabel>
        <Input id="ue-username" value={user.username} disabled className="font-mono" />
        <FieldDescription>Usernames can't be changed.</FieldDescription>
      </Field>
      <Field data-invalid={!!errors.fullName}>
        <FieldLabel htmlFor="ue-fullname">Full name</FieldLabel>
        <Input id="ue-fullname" autoFocus value={fullName} onChange={(e) => setFullName(e.target.value)} aria-invalid={!!errors.fullName} />
        <FieldError>{errors.fullName}</FieldError>
      </Field>
      <Field data-invalid={!!errors.role}>
        <FieldLabel>Role</FieldLabel>
        {user.role === "admin" ? (
          <>
            <div className="flex items-center justify-between border px-3 py-2">
              <span className="text-xs font-medium">{ROLE_LABEL.admin}</span>
              <span className="text-[11px] text-muted-foreground">{ROLE_DESCRIPTION.admin}</span>
            </div>
            <FieldDescription>
              Admin accounts are provisioned at setup, so their role can't be changed here.
            </FieldDescription>
          </>
        ) : (
          <>
            <RolePicker value={role} onChange={setRole} disabled={isSelf} />
            {isSelf && <FieldDescription>You can't change your own role.</FieldDescription>}
          </>
        )}
      </Field>
    </form>
  )
}

function PasswordForm({
  user,
  onPending,
  onDone,
}: {
  user: User
  onPending: (p: boolean) => void
  onDone: () => void
}) {
  const [password, setPassword] = React.useState("")
  const [confirm, setConfirm] = React.useState("")
  const [errors, setErrors] = React.useState<{ password?: string; confirm?: string }>({})

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const next: typeof errors = {}
    const pw = validatePassword(password)
    if (pw) next.password = pw
    if (!pw && confirm !== password) next.confirm = "Passwords don't match"
    setErrors(next)
    if (hasErrors(next)) return
    onPending(true)
    try {
      await api.setPassword(user.id, password)
      toast.success("Password updated", { description: `@${user.username} must sign in again.` })
      onDone()
    } catch (err) {
      setErrors({ password: errorMessage(err) })
    } finally {
      onPending(false)
    }
  }

  return (
    <form id="user-password-form" noValidate onSubmit={submit} className="space-y-4">
      <Field data-invalid={!!errors.password}>
        <FieldLabel htmlFor="up-password">New password</FieldLabel>
        <PasswordInput
          id="up-password"
          value={password}
          onChange={(v) => {
            setPassword(v)
            setErrors({})
          }}
          invalid={!!errors.password}
        />
        {errors.password ? (
          <FieldError>{errors.password}</FieldError>
        ) : (
          <FieldDescription>12–128 characters, no spaces.</FieldDescription>
        )}
      </Field>
      <Field data-invalid={!!errors.confirm}>
        <FieldLabel htmlFor="up-confirm">Confirm password</FieldLabel>
        <Input
          id="up-confirm"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => {
            setConfirm(e.target.value)
            setErrors({})
          }}
          aria-invalid={!!errors.confirm}
          className="font-mono"
        />
        <FieldError>{errors.confirm}</FieldError>
      </Field>
    </form>
  )
}
