import * as React from "react"
import { toast } from "sonner"

import { api } from "@/lib/api"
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

/**
 * The session lives in an HttpOnly cookie that JavaScript can't read, so the
 * app learns whether it is signed in by asking the API (`GET /api/auth/me`).
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null)
  const [status, setStatus] = React.useState<Status>("loading")
  const authenticated = React.useRef(false)

  const setSignedIn = React.useCallback((u: User | null) => {
    authenticated.current = !!u
    setUser(u)
    setStatus(u ? "authenticated" : "anonymous")
  }, [])

  React.useEffect(() => {
    api
      .me()
      .then((u) => setSignedIn(u))
      .catch(() => setSignedIn(null))
  }, [setSignedIn])

  React.useEffect(
    () =>
      onUnauthorized(() => {
        if (!authenticated.current) return
        setSignedIn(null)
        toast.error("Your session ended. Please sign in again.")
      }),
    [setSignedIn]
  )

  const signIn = React.useCallback(
    async (username: string, password: string) => {
      const session = await api.login(username, password)
      setSignedIn(session.user)
      return session.user
    },
    [setSignedIn]
  )

  const signOut = React.useCallback(async () => {
    try {
      await api.logout()
    } catch {
      /* the cookie may already be gone; sign out locally regardless */
    } finally {
      setSignedIn(null)
    }
  }, [setSignedIn])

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
