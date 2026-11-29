import * as React from "react"
import { toast } from "sonner"

import { api, tokenStore } from "@/lib/api"
import { can, type Permission } from "@/lib/permissions"
import type { User } from "@/lib/types"

import { onUnauthorized } from "./auth-events"

type Status = "loading" | "authenticated" | "anonymous"

interface AuthState {
  status: Status
  user: User | null
  signIn: (username: string, password: string) => Promise<User>
  signOut: () => Promise<void>
  can: (permission: Permission) => boolean
}

const AuthContext = React.createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null)
  const [status, setStatus] = React.useState<Status>(() =>
    tokenStore.get() ? "loading" : "anonymous"
  )

  React.useEffect(() => {
    if (!tokenStore.get()) return
    api
      .me()
      .then((u) => {
        setUser(u)
        setStatus("authenticated")
      })
      .catch(() => {
        tokenStore.set(null)
        setStatus("anonymous")
      })
  }, [])

  React.useEffect(
    () =>
      onUnauthorized(() => {
        if (!tokenStore.get()) return
        tokenStore.set(null)
        setUser(null)
        setStatus("anonymous")
        toast.error("Your session ended. Please sign in again.")
      }),
    []
  )

  const signIn = React.useCallback(async (username: string, password: string) => {
    const session = await api.login(username, password)
    tokenStore.set(session.token)
    setUser(session.user)
    setStatus("authenticated")
    return session.user
  }, [])

  const signOut = React.useCallback(async () => {
    try {
      await api.logout()
    } finally {
      tokenStore.set(null)
      setUser(null)
      setStatus("anonymous")
    }
  }, [])

  const value = React.useMemo<AuthState>(
    () => ({
      status,
      user,
      signIn,
      signOut,
      can: (p) => can(user?.role, p),
    }),
    [status, user, signIn, signOut]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = React.useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used within AuthProvider")
  return ctx
}
