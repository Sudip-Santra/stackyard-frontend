export type Role = "admin" | "auditor" | "technician"

export interface User {
  id: number
  username: string
  fullName: string
  role: Role
  isActive: boolean
  createdAt: string
  lastLoginAt: string | null
}

export interface Pallet {
  id: number
  palletNumber: string
  barcode: string
  product: string
  quantity: number
  location: string
  loadedAt: string
  loadedBy: string
  status?: "in_stock" | "unloaded"
}

export type ShuttleState = "idle" | "busy" | "charging" | "fault"

export interface Shuttle {
  code: string
  name: string
  status: ShuttleState
  battery: number
  position: string
  updatedAt: string
}

export type MovementType = "load" | "unload"

export interface Movement {
  id: number
  type: MovementType
  palletNumber: string
  product: string
  location: string
  performedBy: string
  at: string
}

export interface OccupancyPoint {
  date: string
  occupied: number
  free: number
  live: boolean
}

export interface WarehouseSnapshot {
  pallets: Pallet[]
  shuttle: Shuttle
  capacity: number
  occupied: number
  free: number
  syncedAt: string
}

export interface LoadInput {
  palletNumber: string
  barcode: string
  product: string
  quantity: number
  location: string
}

export interface UserInput {
  username: string
  fullName: string
  role: Role
  password?: string
}

export interface UserUpdate {
  fullName: string
  role: Role
  isActive: boolean
}

/** Login response. The session token itself is only in an HttpOnly cookie. */
export interface Session {
  user: User
  expiresAt: string
}

export type ActivityModule = "auth" | "stock" | "shuttle" | "users"
export type ActivityOutcome = "success" | "failure"

export type ActivityAction =
  | "login"
  | "login_failed"
  | "logout"
  | "permission_denied"
  | "pallet_loaded"
  | "load_failed"
  | "pallet_unloaded"
  | "unload_failed"
  | "shuttle_transfer"
  | "user_created"
  | "user_create_failed"
  | "user_updated"
  | "user_update_failed"
  | "password_reset"
  | "access_removed"
  | "access_restored"

export interface ActivityActor {
  id: number
  username: string
  fullName: string
  role: Role
}

export interface ActivityChange {
  field: string
  from: string | null
  to: string | null
}

export interface ActivityEntry {
  id: number
  at: string
  module: ActivityModule
  action: ActivityAction
  outcome: ActivityOutcome
  summary: string
  actor: ActivityActor | null
  /** Username typed on a failed sign-in when no account matched. */
  attemptedUsername?: string
  target?: { type: "pallet" | "location" | "user" | "session"; id: string; label?: string }
  message?: string
  changes?: ActivityChange[]
  metadata?: Record<string, string | number>
  client: {
    requestId: string
    sessionId?: string
    ip: string
    device: string
  }
}

export interface ActivityQuery {
  from?: string
  to?: string
  modules?: ActivityModule[]
  outcome?: ActivityOutcome
  q?: string
  offset?: number
  limit?: number
}

export interface ActivityPage {
  items: ActivityEntry[]
  total: number
  offset?: number
  limit?: number
  /** Counts per module for the current time range, search and outcome. */
  moduleCounts: Record<ActivityModule, number>
}
