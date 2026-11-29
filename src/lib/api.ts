/**
 * HTTP client for the Stackyard Django REST API.
 *
 * Base URL comes from VITE_API_BASE_URL / API_BASE_URL / REACT_APP_API_BASE_URL
 * (see vite.config.ts). Auth is an HttpOnly session cookie set by the API on
 * login: JavaScript never sees the token; the browser attaches it to every
 * request (`credentials: "include"`). Errors are normalised to
 * ApiError {status, message, fieldErrors}.
 */
import type {
  ActivityEntry,
  ActivityPage,
  ActivityQuery,
  LoadInput,
  Movement,
  OccupancyPoint,
  Pallet,
  Session,
  Shuttle,
  User,
  UserInput,
  UserUpdate,
  WarehouseSnapshot,
} from "./types"

/**
 * API origin. Empty means "same origin as the UI" (set VITE_API_BASE_URL=/ when the
 * UI host proxies /api to the API, as in the hosted deployment).
 */
export const API_BASE_URL = __API_BASE_URL__

export class ApiError extends Error {
  status: number
  fieldErrors?: Record<string, string>
  constructor(status: number, message: string, fieldErrors?: Record<string, string>) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors && Object.keys(fieldErrors).length ? fieldErrors : undefined
  }
}

/* ------------------------------------------------------------------ */
/* Change notifications                                               */
/* ------------------------------------------------------------------ */
// After this tab mutates data, views refetch immediately instead of waiting
// for their next poll. Changes from other sessions arrive via polling (≤5 s).

const listeners = new Set<() => void>()

function emitChange() {
  listeners.forEach((l) => l())
}

export function onDataChange(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/* ------------------------------------------------------------------ */
/* Request helper                                                     */
/* ------------------------------------------------------------------ */

type Query = Record<string, string | number | undefined>

async function request<T>(
  method: "GET" | "POST" | "PATCH",
  path: string,
  { body, query }: { body?: unknown; query?: Query } = {}
): Promise<T> {
  const url = new URL(path, API_BASE_URL || window.location.origin)
  for (const [k, v] of Object.entries(query ?? {}))
    if (v !== undefined && v !== "") url.searchParams.set(k, String(v))

  const headers: Record<string, string> = { Accept: "application/json" }
  if (body !== undefined) headers["Content-Type"] = "application/json"

  let res: Response
  try {
    res = await fetch(url, {
      method,
      headers,
      credentials: "include",
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.")
  }

  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const detail =
      (data && typeof data.detail === "string" && data.detail) ||
      (res.status >= 500 ? "The server had a problem. Please try again." : `Request failed (${res.status}).`)
    throw new ApiError(res.status, detail, data?.fieldErrors)
  }
  return data as T
}

const get = <T>(path: string, query?: Query) => request<T>("GET", path, { query })

async function mutate<T>(method: "POST" | "PATCH", path: string, body?: unknown) {
  const result = await request<T>(method, path, { body })
  emitChange()
  return result
}

/* ------------------------------------------------------------------ */
/* Response normalisation                                             */
/* ------------------------------------------------------------------ */

/** "2026-11-23" → local midnight ISO, so weekday labels don't shift by time zone. */
const localDate = (ymd: string) => new Date(`${ymd}T00:00:00`).toISOString()

type RawActivity = Omit<ActivityEntry, "actor" | "target" | "attemptedUsername" | "message"> & {
  actor: ActivityEntry["actor"]
  target: ActivityEntry["target"] | null
  attemptedUsername: string
  message: string
}

const normaliseActivity = (e: RawActivity): ActivityEntry => ({
  ...e,
  target: e.target ?? undefined,
  attemptedUsername: e.attemptedUsername || undefined,
  message: e.message || undefined,
  changes: e.changes?.length ? e.changes : undefined,
  metadata: e.metadata && Object.keys(e.metadata).length ? e.metadata : undefined,
  client: { ...e.client, sessionId: e.client.sessionId || undefined },
})

/* ------------------------------------------------------------------ */
/* Endpoints                                                          */
/* ------------------------------------------------------------------ */

export const api = {
  // Auth
  login: (username: string, password: string) =>
    request<Session>("POST", "/api/auth/login", { body: { username, password } }),
  logout: () => request<void>("POST", "/api/auth/logout"),
  me: () => get<User>("/api/auth/me"),

  // Warehouse
  warehouse: () => get<WarehouseSnapshot>("/api/warehouse"),
  movements: (limit = 20) => get<Movement[]>("/api/warehouse/movements", { limit }),
  loadPallet: (input: LoadInput) => mutate<Pallet>("POST", "/api/warehouse/load", input),
  unloadPallet: (location: string) =>
    mutate<Pallet>("POST", `/api/warehouse/locations/${encodeURIComponent(location)}/unload`),
  shuttle: () => get<Shuttle>("/api/shuttle"),

  // Dashboard
  occupancyHistory: async (): Promise<OccupancyPoint[]> => {
    const res = await get<{ points: (Omit<OccupancyPoint, "date"> & { date: string })[] }>(
      "/api/dashboard/history"
    )
    return res.points.map((p) => ({ ...p, date: localDate(p.date) }))
  },

  // Users (admin)
  users: () => get<User[]>("/api/users"),
  createUser: (input: UserInput) => mutate<User>("POST", "/api/users", input),
  updateUser: (id: number, patch: UserUpdate) =>
    mutate<User>("PATCH", `/api/users/${id}`, { fullName: patch.fullName, role: patch.role }),
  setPassword: (id: number, password: string) =>
    mutate<void>("POST", `/api/users/${id}/password`, { password }),
  setAccess: (id: number, isActive: boolean) =>
    mutate<User>("POST", `/api/users/${id}/access`, { isActive }),

  // Activity log (admin, auditor)
  activity: async (query: ActivityQuery): Promise<ActivityPage> => {
    const res = await get<Omit<ActivityPage, "items"> & { items: RawActivity[] }>("/api/activity", {
      q: query.q,
      modules: query.modules?.join(","),
      outcome: query.outcome,
      from: query.from,
      to: query.to,
      offset: query.offset,
      limit: query.limit,
    })
    return { ...res, items: res.items.map(normaliseActivity) }
  },
}

export function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : "Something went wrong."
}
