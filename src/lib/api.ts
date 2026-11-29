/**
 * Single entry point the UI talks to. Today it delegates to the in-browser
 * mock server; when the Django API is ready, swap these bodies for fetch()
 * calls — components don't need to change.
 */
import { mockServer, subscribe } from "./mock-server"
import type {
  ActivityQuery,
  LoadInput,
  UserInput,
  UserUpdate,
} from "./types"

export { ApiError } from "./mock-server"

const TOKEN_KEY = "wms.token"

export const tokenStore = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY)
    } catch {
      return null
    }
  },
  set: (token: string | null) => {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token)
      else localStorage.removeItem(TOKEN_KEY)
    } catch {
      /* ignore */
    }
  },
}

const tk = () => tokenStore.get()

export const api = {
  login: (username: string, password: string) =>
    mockServer.login(username, password),
  logout: () => mockServer.logout(tk()),
  me: () => mockServer.me(tk()),

  warehouse: () => mockServer.warehouse(tk()),
  movements: (limit?: number) => mockServer.movements(tk(), limit),
  occupancyHistory: () => mockServer.occupancyHistory(tk()),
  loadPallet: (input: LoadInput) => mockServer.load(tk(), input),
  unloadPallet: (location: string) => mockServer.unload(tk(), location),

  users: () => mockServer.listUsers(tk()),
  createUser: (input: UserInput) => mockServer.createUser(tk(), input),
  updateUser: (id: number, patch: UserUpdate) =>
    mockServer.updateUser(tk(), id, patch),
  setPassword: (id: number, password: string) =>
    mockServer.setPassword(tk(), id, password),
  setAccess: (id: number, isActive: boolean) =>
    mockServer.setAccess(tk(), id, isActive),

  activity: (query: ActivityQuery) => mockServer.activity(tk(), query),
}

/** Notifies when data may have changed (local mutation or another tab). */
export const onDataChange = subscribe

export function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : "Something went wrong."
}
