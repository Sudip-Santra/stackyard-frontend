import type { Role } from "./types"

export type Permission =
  | "warehouse:view"
  | "stock:operate"
  | "dashboard:view"
  | "users:manage"
  | "activity:view"

const MATRIX: Record<Role, Permission[]> = {
  admin: [
    "warehouse:view",
    "stock:operate",
    "dashboard:view",
    "users:manage",
    "activity:view",
  ],
  auditor: ["warehouse:view", "dashboard:view", "activity:view"],
  technician: ["warehouse:view", "stock:operate"],
}

export function can(role: Role | undefined, permission: Permission) {
  return !!role && MATRIX[role].includes(permission)
}

export const ROLES: Role[] = ["admin", "auditor", "technician"]

/** Roles an admin can grant in the app. Admin accounts come from setup only. */
export const ASSIGNABLE_ROLES: Role[] = ["auditor", "technician"]

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  auditor: "Auditor",
  technician: "Technician",
}

export const ROLE_DESCRIPTION: Record<Role, string> = {
  admin: "Full access, including user administration",
  auditor: "Read-only inspection and dashboard",
  technician: "Loads and unloads pallets",
}
