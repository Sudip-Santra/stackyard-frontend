/**
 * In-browser stand-in for the Django REST API.
 *
 * It mirrors the rules the real backend will enforce (auth, role checks,
 * validation, conflict detection) and writes an audit trail entry for every
 * operation — successful or not — so the UI is exercised realistically.
 * State lives in localStorage, so changes are visible across tabs — the
 * same "another session" scenario that 5-second polling covers.
 */
import seed from "@/data/mock-data.json"

import { ROLE_LABEL, can, type Permission } from "./permissions"
import type {
  ActivityAction,
  ActivityActor,
  ActivityEntry,
  ActivityModule,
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
import {
  hasErrors,
  validateLoad,
  validatePassword,
  validateUser,
} from "./validation"
import { STORAGE_CAPACITY, TRANSFER_POINT } from "./warehouse"

export class ApiError extends Error {
  status: number
  fieldErrors?: Record<string, string>
  constructor(
    status: number,
    message: string,
    fieldErrors?: Record<string, string>
  ) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

interface StoredUser extends User {
  password: string
}

interface Db {
  version: 2
  seq: number
  users: StoredUser[]
  pallets: Pallet[]
  movements: Movement[]
  shuttle: Shuttle
  history: { date: string; occupied: number }[]
  sessions: Record<string, number>
  activity: ActivityEntry[]
}

const DB_KEY = "wms.mock-db.v2"
const CHANGE_EVENT = "wms:data-changed"
const MAX_ACTIVITY = 2000

const hoursAgo = (h: number) =>
  new Date(Date.now() - h * 3_600_000).toISOString()

const startOfDay = (daysAgo: number) => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - daysAgo)
  return d.toISOString()
}

/* ------------------------------------------------------------------ */
/* Request context (what a real API would read from the request)      */
/* ------------------------------------------------------------------ */

const randomId = (len = 10) =>
  Array.from(crypto.getRandomValues(new Uint8Array(len)), (b) =>
    "abcdefghijklmnopqrstuvwxyz0123456789".charAt(b % 36)
  ).join("")

function describeDevice() {
  const ua = navigator.userAgent
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Chrome\//.test(ua)
      ? "Chrome"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Safari\//.test(ua)
          ? "Safari"
          : "Browser"
  const os = /Windows/.test(ua)
    ? "Windows"
    : /Android/.test(ua)
      ? "Android"
      : /iPhone|iPad/.test(ua)
        ? "iOS"
        : /Mac OS/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "Unknown OS"
  const mobile = /Mobi/.test(ua) ? " · mobile" : ""
  return `${browser} · ${os}${mobile}`
}

const LOCAL_IP = "10.0.4.21"
const sessionRef = (token: string | null | undefined) =>
  token ? `ses_${token.replace(/-/g, "").slice(0, 10)}` : undefined

/* ------------------------------------------------------------------ */
/* Seed                                                               */
/* ------------------------------------------------------------------ */

const SEED_DEVICES = [
  "Chrome · Windows",
  "Edge · Windows",
  "Safari · iOS · mobile",
  "Chrome · Android · mobile",
]
const SEED_IPS = ["10.0.4.21", "10.0.4.37", "10.0.6.12", "10.0.4.58"]

function buildSeed(): Db {
  let seq = 100
  const users: StoredUser[] = seed.users.map((u) => ({
    id: u.id,
    username: u.username,
    fullName: u.fullName,
    role: u.role as User["role"],
    isActive: u.isActive,
    password: u.password,
    createdAt: hoursAgo(u.createdDaysAgo * 24),
    lastLoginAt: hoursAgo(u.lastLoginHoursAgo),
  }))
  const pallets: Pallet[] = seed.pallets.map((p) => ({
    id: ++seq,
    palletNumber: p.palletNumber,
    barcode: p.barcode,
    product: p.product,
    quantity: p.quantity,
    location: p.location,
    loadedAt: hoursAgo(p.loadedHoursAgo),
    loadedBy: p.loadedBy,
  }))
  const movements: Movement[] = seed.movements.map((m) => ({
    id: ++seq,
    type: m.type as Movement["type"],
    palletNumber: m.palletNumber,
    product: m.product,
    location: m.location,
    performedBy: m.performedBy,
    at: hoursAgo(m.hoursAgo),
  }))

  const db: Db = {
    version: 2,
    seq: 1000,
    users,
    pallets,
    movements,
    shuttle: {
      code: seed.shuttle.code,
      name: seed.shuttle.name,
      status: seed.shuttle.status as Shuttle["status"],
      battery: seed.shuttle.battery,
      position: seed.shuttle.position,
      updatedAt: hoursAgo(seed.shuttle.updatedMinutesAgo / 60),
    },
    history: seed.occupancyHistory.map((h) => ({
      date: startOfDay(h.daysAgo),
      occupied: h.occupied,
    })),
    sessions: {},
    activity: [],
  }
  db.activity = seedActivity(db)
  return db
}

/** Reproducible audit history derived from the seed records. */
function seedActivity(db: Db): ActivityEntry[] {
  const byName = new Map(db.users.map((u) => [u.username, u]))
  const actor = (username?: string) => {
    const u = username ? byName.get(username) : undefined
    return u ? toActor(u) : null
  }
  let n = 0
  const client = (i = n) => ({
    requestId: `req_seed${String(i).padStart(4, "0")}`,
    sessionId: `ses_seed${String(i % 7).padStart(3, "0")}`,
    ip: SEED_IPS[i % SEED_IPS.length]!,
    device: SEED_DEVICES[i % SEED_DEVICES.length]!,
  })
  const out: Omit<ActivityEntry, "id">[] = []
  const push = (e: Omit<ActivityEntry, "id" | "client">, c = client()) => {
    out.push({ ...e, client: c })
    n++
  }

  for (const u of seed.users) {
    const created = byName.get(u.username)!
    push({
      at: created.createdAt,
      module: "users",
      action: "user_created",
      outcome: "success",
      summary: `${u.fullName} added as ${ROLE_LABEL[created.role]}`,
      actor: u.username === "demo_admin" ? null : actor("demo_admin"),
      target: { type: "user", id: u.username, label: u.fullName },
      changes: [
        { field: "Username", from: null, to: u.username },
        { field: "Full name", from: null, to: u.fullName },
        { field: "Role", from: null, to: ROLE_LABEL[created.role] },
      ],
    })
    push({
      at: created.lastLoginAt!,
      module: "auth",
      action: "login",
      outcome: "success",
      summary: `${u.fullName} signed in`,
      actor: actor(u.username),
      target: { type: "session", id: client().sessionId! },
    })
  }

  for (const m of seed.movements) {
    const at = hoursAgo(m.hoursAgo)
    const p = seed.pallets.find((x) => x.palletNumber === m.palletNumber)
    const isLoad = m.type === "load"
    push({
      at,
      module: "stock",
      action: isLoad ? "pallet_loaded" : "pallet_unloaded",
      outcome: "success",
      summary: isLoad
        ? `${m.palletNumber} loaded to ${m.location}`
        : `${m.palletNumber} unloaded from ${m.location} to A1`,
      actor: actor(m.performedBy),
      target: { type: "pallet", id: m.palletNumber, label: m.product },
      changes: [
        {
          field: `Location ${m.location}`,
          from: isLoad ? "Free" : m.palletNumber,
          to: isLoad ? m.palletNumber : "Free",
        },
      ],
      metadata: {
        "Pallet number": m.palletNumber,
        Item: m.product,
        ...(p ? { Barcode: p.barcode, Quantity: p.quantity } : {}),
        Location: m.location,
      },
    })
    push({
      at,
      module: "shuttle",
      action: "shuttle_transfer",
      outcome: "success",
      summary: isLoad
        ? `SH-01 moved ${m.palletNumber}: A1 → ${m.location}`
        : `SH-01 moved ${m.palletNumber}: ${m.location} → A1`,
      actor: actor(m.performedBy),
      target: { type: "pallet", id: m.palletNumber, label: m.product },
      metadata: {
        Shuttle: "SH-01",
        From: isLoad ? TRANSFER_POINT : m.location,
        To: isLoad ? m.location : TRANSFER_POINT,
        Reason: isLoad ? "Load" : "Unload",
      },
    })
  }

  for (const x of seed.activityExtras) {
    const c = client()
    push(
      {
        at: hoursAgo(x.hoursAgo),
        module: x.module as ActivityModule,
        action: x.action as ActivityAction,
        outcome: /failed|denied/.test(x.action) ? "failure" : "success",
        summary: x.summary,
        actor: actor(x.actor),
        attemptedUsername: x.attemptedUsername,
        message: x.message,
        target: x.target as ActivityEntry["target"],
        changes: x.changes,
        metadata: x.metadata as ActivityEntry["metadata"],
      },
      { ...c, ip: x.ip ?? c.ip, device: x.device ?? c.device }
    )
  }

  return out
    .sort((a, b) => a.at.localeCompare(b.at))
    .map((e, i) => ({ ...e, id: 1 + i }))
}

/* ------------------------------------------------------------------ */
/* Storage                                                            */
/* ------------------------------------------------------------------ */

function read(): Db {
  try {
    const raw = localStorage.getItem(DB_KEY)
    if (raw) return JSON.parse(raw) as Db
  } catch {
    /* fall through to seed */
  }
  const db = buildSeed()
  write(db, false)
  return db
}

function write(db: Db, notify = true) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db))
  } catch {
    /* storage unavailable: state lives for this page only */
  }
  if (notify) window.dispatchEvent(new Event(CHANGE_EVENT))
}

/** Fires on local mutations and on writes from other tabs. */
export function subscribe(listener: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === DB_KEY) listener()
  }
  window.addEventListener(CHANGE_EVENT, listener)
  window.addEventListener("storage", onStorage)
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener)
    window.removeEventListener("storage", onStorage)
  }
}

const latency = () =>
  new Promise((r) => setTimeout(r, 150 + Math.random() * 200))

function publicUser(u: StoredUser): User {
  const { password, ...rest } = u
  void password
  return rest
}

const toActor = (u: User): ActivityActor => ({
  id: u.id,
  username: u.username,
  fullName: u.fullName,
  role: u.role,
})

/* ------------------------------------------------------------------ */
/* Audit trail                                                        */
/* ------------------------------------------------------------------ */

interface Ctx {
  token: string | null
  actor: ActivityActor | null
}

function record(
  db: Db,
  ctx: Ctx,
  e: Omit<ActivityEntry, "id" | "at" | "client" | "actor" | "outcome"> & {
    outcome?: ActivityEntry["outcome"]
  }
) {
  const lastId = db.activity.at(-1)?.id ?? 0
  db.activity.push({
    id: lastId + 1,
    at: new Date().toISOString(),
    outcome: "success",
    actor: ctx.actor,
    ...e,
    client: {
      requestId: `req_${randomId()}`,
      sessionId: sessionRef(ctx.token),
      ip: LOCAL_IP,
      device: describeDevice(),
    },
  })
  if (db.activity.length > MAX_ACTIVITY)
    db.activity.splice(0, db.activity.length - MAX_ACTIVITY)
}

/** Records a failed operation, persists it, then rethrows. */
function fail(
  db: Db,
  ctx: Ctx,
  err: unknown,
  e: Omit<
    ActivityEntry,
    "id" | "at" | "client" | "actor" | "outcome" | "message"
  >
): never {
  const message = err instanceof Error ? err.message : String(err)
  const fieldErrors =
    err instanceof ApiError && err.fieldErrors
      ? Object.fromEntries(
          Object.entries(err.fieldErrors).map(([k, v]) => [`Error · ${k}`, v])
        )
      : {}
  record(db, ctx, {
    ...e,
    outcome: "failure",
    message,
    metadata: { ...e.metadata, ...fieldErrors },
  })
  write(db)
  throw err
}

const PERMISSION_ACTION: Record<Permission, string> = {
  "warehouse:view": "view the warehouse",
  "stock:operate": "load or unload pallets",
  "dashboard:view": "open the audit dashboard",
  "users:manage": "manage users",
  "activity:view": "view the activity log",
}

function authorize(db: Db, token: string | null, permission?: Permission) {
  const userId = token ? db.sessions[token] : undefined
  const user = db.users.find((u) => u.id === userId)
  if (!user || !user.isActive)
    throw new ApiError(401, "Your session has expired. Sign in again.")
  if (permission && !can(user.role, permission)) {
    const err = new ApiError(403, "You don't have permission to do that.")
    fail(db, { token, actor: toActor(user) }, err, {
      module: "auth",
      action: "permission_denied",
      summary: `${user.fullName} was denied: ${PERMISSION_ACTION[permission]}`,
      metadata: {
        "Required permission": permission,
        Role: ROLE_LABEL[user.role],
      },
    })
  }
  return user
}

async function handle<T>(fn: (db: Db) => T): Promise<T> {
  await latency()
  return fn(read())
}

function revokeSessions(db: Db, userId: number) {
  let count = 0
  for (const [t, uid] of Object.entries(db.sessions))
    if (uid === userId) {
      delete db.sessions[t]
      count++
    }
  return count
}

const FAULT_MESSAGE = "The shuttle is reporting a fault. Operations are paused."

/* ------------------------------------------------------------------ */
/* Endpoints                                                          */
/* ------------------------------------------------------------------ */

export const mockServer = {
  login: (username: string, password: string) =>
    handle<Session>((db) => {
      const name = username.trim().toLowerCase()
      const user = db.users.find((u) => u.username === name)
      const anon: Ctx = { token: null, actor: user ? toActor(user) : null }
      if (!user || user.password !== password)
        fail(db, anon, new ApiError(400, "Incorrect username or password."), {
          module: "auth",
          action: "login_failed",
          summary: user
            ? `Sign-in failed for ${user.fullName}`
            : `Sign-in failed for unknown user "${name}"`,
          attemptedUsername: user ? undefined : name,
          metadata: { Reason: user ? "Wrong password" : "Unknown username" },
        })
      if (!user.isActive)
        fail(
          db,
          anon,
          new ApiError(403, "Access for this account has been removed."),
          {
            module: "auth",
            action: "login_failed",
            summary: `Sign-in blocked for ${user.fullName}`,
            metadata: { Reason: "Access removed" },
          }
        )
      const token = crypto.randomUUID()
      db.sessions[token] = user.id
      user.lastLoginAt = new Date().toISOString()
      record(
        db,
        { token, actor: toActor(user) },
        {
          module: "auth",
          action: "login",
          summary: `${user.fullName} signed in`,
          target: { type: "session", id: sessionRef(token)! },
          metadata: { Role: ROLE_LABEL[user.role] },
        }
      )
      write(db)
      return { token, user: publicUser(user) }
    }),

  logout: (token: string | null) =>
    handle((db) => {
      const user = db.users.find(
        (u) => u.id === (token ? db.sessions[token] : -1)
      )
      if (token) delete db.sessions[token]
      if (user)
        record(
          db,
          { token, actor: toActor(user) },
          {
            module: "auth",
            action: "logout",
            summary: `${user.fullName} signed out`,
            target: { type: "session", id: sessionRef(token)! },
          }
        )
      write(db)
    }),

  me: (token: string | null) =>
    handle((db) => publicUser(authorize(db, token))),

  warehouse: (token: string | null) =>
    handle<WarehouseSnapshot>((db) => {
      authorize(db, token, "warehouse:view")
      return {
        pallets: db.pallets,
        shuttle: db.shuttle,
        syncedAt: new Date().toISOString(),
      }
    }),

  movements: (token: string | null, limit = 20) =>
    handle<Movement[]>((db) => {
      authorize(db, token, "warehouse:view")
      return [...db.movements]
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, limit)
    }),

  occupancyHistory: (token: string | null) =>
    handle<OccupancyPoint[]>((db) => {
      authorize(db, token, "dashboard:view")
      const today = startOfDay(0)
      const past = db.history
        .filter((h) => h.date < today)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-6)
        .map((h) => ({
          date: h.date,
          occupied: h.occupied,
          free: STORAGE_CAPACITY - h.occupied,
          live: false,
        }))
      const occupied = db.pallets.length
      return [
        ...past,
        {
          date: today,
          occupied,
          free: STORAGE_CAPACITY - occupied,
          live: true,
        },
      ]
    }),

  load: (token: string | null, input: LoadInput) =>
    handle<Pallet>((db) => {
      const user = authorize(db, token, "stock:operate")
      const ctx: Ctx = { token, actor: toActor(user) }
      const palletNumber = input.palletNumber.trim().toUpperCase()
      const barcode = input.barcode.trim()
      const location = input.location.toUpperCase()
      const attempt = {
        "Pallet number": palletNumber || "—",
        Barcode: barcode || "—",
        Item: input.product.trim() || "—",
        Quantity: Number.isFinite(input.quantity) ? input.quantity : "—",
        Destination: location || "—",
      }
      const failure = {
        module: "stock" as const,
        action: "load_failed" as const,
        summary: `Load of ${palletNumber || "pallet"} to ${location || "?"} failed`,
        target: location
          ? { type: "location" as const, id: location }
          : undefined,
        metadata: attempt,
      }
      try {
        const errors = validateLoad(input) as Record<string, string>
        if (
          !errors.palletNumber &&
          db.pallets.some((p) => p.palletNumber === palletNumber)
        )
          errors.palletNumber = "This pallet is already in stock"
        if (!errors.barcode && db.pallets.some((p) => p.barcode === barcode))
          errors.barcode = "A pallet with this barcode is already in stock"
        if (hasErrors(errors))
          throw new ApiError(400, "Please fix the highlighted fields.", errors)
        if (db.pallets.some((p) => p.location === location))
          throw new ApiError(
            409,
            `${location} was just filled by another session. Pick another location.`,
            { location: `${location} is no longer free` }
          )
        if (db.shuttle.status === "fault")
          throw new ApiError(409, FAULT_MESSAGE)
      } catch (err) {
        fail(db, ctx, err, failure)
      }

      const now = new Date().toISOString()
      const pallet: Pallet = {
        id: ++db.seq,
        palletNumber,
        barcode,
        product: input.product.trim(),
        quantity: input.quantity,
        location,
        loadedAt: now,
        loadedBy: user.username,
      }
      db.pallets.push(pallet)
      db.movements.push({
        id: ++db.seq,
        type: "load",
        palletNumber,
        product: pallet.product,
        location,
        performedBy: user.username,
        at: now,
      })
      db.shuttle = { ...db.shuttle, position: TRANSFER_POINT, updatedAt: now }
      record(db, ctx, {
        module: "stock",
        action: "pallet_loaded",
        summary: `${palletNumber} loaded to ${location}`,
        target: { type: "pallet", id: palletNumber, label: pallet.product },
        changes: [
          { field: `Location ${location}`, from: "Free", to: palletNumber },
        ],
        metadata: {
          "Pallet number": palletNumber,
          Barcode: barcode,
          Item: pallet.product,
          Quantity: pallet.quantity,
          Location: location,
          "Occupied after": `${db.pallets.length} / ${STORAGE_CAPACITY}`,
        },
      })
      record(db, ctx, {
        module: "shuttle",
        action: "shuttle_transfer",
        summary: `${db.shuttle.code} moved ${palletNumber}: A1 → ${location}`,
        target: { type: "pallet", id: palletNumber, label: pallet.product },
        metadata: {
          Shuttle: db.shuttle.code,
          From: TRANSFER_POINT,
          To: location,
          Reason: "Load",
          Battery: `${db.shuttle.battery}%`,
        },
      })
      write(db)
      return pallet
    }),

  unload: (token: string | null, location: string) =>
    handle<Pallet>((db) => {
      const user = authorize(db, token, "stock:operate")
      const ctx: Ctx = { token, actor: toActor(user) }
      const loc = location.toUpperCase()
      const idx = db.pallets.findIndex((p) => p.location === loc)
      try {
        if (loc === TRANSFER_POINT)
          throw new ApiError(
            400,
            "A1 is the transfer point and holds no stock."
          )
        if (idx === -1)
          throw new ApiError(
            409,
            `${loc} is already empty. It may have been unloaded in another session.`
          )
        if (db.shuttle.status === "fault")
          throw new ApiError(409, FAULT_MESSAGE)
      } catch (err) {
        fail(db, ctx, err, {
          module: "stock",
          action: "unload_failed",
          summary: `Unload from ${loc} failed`,
          target: { type: "location", id: loc },
          metadata: { Location: loc },
        })
      }
      const pallet = db.pallets.splice(idx, 1)[0]!
      const now = new Date().toISOString()
      db.movements.push({
        id: ++db.seq,
        type: "unload",
        palletNumber: pallet.palletNumber,
        product: pallet.product,
        location: loc,
        performedBy: user.username,
        at: now,
      })
      db.shuttle = { ...db.shuttle, position: TRANSFER_POINT, updatedAt: now }
      record(db, ctx, {
        module: "stock",
        action: "pallet_unloaded",
        summary: `${pallet.palletNumber} unloaded from ${loc} to A1`,
        target: {
          type: "pallet",
          id: pallet.palletNumber,
          label: pallet.product,
        },
        changes: [
          { field: `Location ${loc}`, from: pallet.palletNumber, to: "Free" },
        ],
        metadata: {
          "Pallet number": pallet.palletNumber,
          Barcode: pallet.barcode,
          Item: pallet.product,
          Quantity: pallet.quantity,
          Location: loc,
          "Stored since": pallet.loadedAt,
          "Loaded by": pallet.loadedBy,
          "Occupied after": `${db.pallets.length} / ${STORAGE_CAPACITY}`,
        },
      })
      record(db, ctx, {
        module: "shuttle",
        action: "shuttle_transfer",
        summary: `${db.shuttle.code} moved ${pallet.palletNumber}: ${loc} → A1`,
        target: {
          type: "pallet",
          id: pallet.palletNumber,
          label: pallet.product,
        },
        metadata: {
          Shuttle: db.shuttle.code,
          From: loc,
          To: TRANSFER_POINT,
          Reason: "Unload",
          Battery: `${db.shuttle.battery}%`,
        },
      })
      write(db)
      return pallet
    }),

  listUsers: (token: string | null) =>
    handle<User[]>((db) => {
      authorize(db, token, "users:manage")
      return db.users.map(publicUser)
    }),

  createUser: (token: string | null, input: UserInput) =>
    handle<User>((db) => {
      const me = authorize(db, token, "users:manage")
      const ctx: Ctx = { token, actor: toActor(me) }
      const username = input.username.trim().toLowerCase()
      try {
        const errors = validateUser(input, true) as Record<string, string>
        if (!errors.username && db.users.some((u) => u.username === username))
          errors.username = "Username is already taken"
        if (hasErrors(errors))
          throw new ApiError(400, "Please fix the highlighted fields.", errors)
      } catch (err) {
        fail(db, ctx, err, {
          module: "users",
          action: "user_create_failed",
          summary: `Creating user "${username || "?"}" failed`,
          metadata: {
            Username: username || "—",
            Role: input.role ? ROLE_LABEL[input.role] : "—",
          },
        })
      }
      const user: StoredUser = {
        id: ++db.seq,
        username,
        fullName: input.fullName.trim(),
        role: input.role,
        isActive: true,
        password: input.password!,
        createdAt: new Date().toISOString(),
        lastLoginAt: null,
      }
      db.users.push(user)
      record(db, ctx, {
        module: "users",
        action: "user_created",
        summary: `${user.fullName} added as ${ROLE_LABEL[user.role]}`,
        target: { type: "user", id: user.username, label: user.fullName },
        changes: [
          { field: "Username", from: null, to: user.username },
          { field: "Full name", from: null, to: user.fullName },
          { field: "Role", from: null, to: ROLE_LABEL[user.role] },
          { field: "Password", from: null, to: "Set (hidden)" },
        ],
      })
      write(db)
      return publicUser(user)
    }),

  updateUser: (token: string | null, id: number, patch: UserUpdate) =>
    handle<User>((db) => {
      const me = authorize(db, token, "users:manage")
      const ctx: Ctx = { token, actor: toActor(me) }
      const user = db.users.find((u) => u.id === id)
      try {
        if (!user) throw new ApiError(404, "User not found.")
        const errors = validateUser(
          { ...patch, username: user.username },
          false
        ) as Record<string, string>
        if (hasErrors(errors))
          throw new ApiError(400, "Please fix the highlighted fields.", errors)
        if (me.id === id && (patch.role !== "admin" || !patch.isActive))
          throw new ApiError(
            400,
            "You can't change the role or access of your own account."
          )
      } catch (err) {
        fail(db, ctx, err, {
          module: "users",
          action: "user_update_failed",
          summary: `Updating ${user?.fullName ?? `user #${id}`} failed`,
          target: user
            ? { type: "user", id: user.username, label: user.fullName }
            : undefined,
        })
      }
      const u = user!
      const changes = [
        { field: "Full name", from: u.fullName, to: patch.fullName.trim() },
        { field: "Role", from: ROLE_LABEL[u.role], to: ROLE_LABEL[patch.role] },
        {
          field: "Status",
          from: u.isActive ? "Active" : "Access removed",
          to: patch.isActive ? "Active" : "Access removed",
        },
      ].filter((c) => c.from !== c.to)
      u.fullName = patch.fullName.trim()
      u.role = patch.role
      u.isActive = patch.isActive
      const revoked = u.isActive ? 0 : revokeSessions(db, id)
      record(db, ctx, {
        module: "users",
        action: "user_updated",
        summary: changes.length
          ? `${u.fullName} updated`
          : `${u.fullName} saved with no changes`,
        target: { type: "user", id: u.username, label: u.fullName },
        changes,
        metadata: revoked ? { "Sessions revoked": revoked } : undefined,
      })
      write(db)
      return publicUser(u)
    }),

  setPassword: (token: string | null, id: number, password: string) =>
    handle((db) => {
      const me = authorize(db, token, "users:manage")
      const ctx: Ctx = { token, actor: toActor(me) }
      const user = db.users.find((u) => u.id === id)
      try {
        if (!user) throw new ApiError(404, "User not found.")
        const err = validatePassword(password)
        if (err) throw new ApiError(400, err, { password: err })
      } catch (err) {
        fail(db, ctx, err, {
          module: "users",
          action: "password_reset",
          summary: `Password reset for ${user?.fullName ?? `user #${id}`} failed`,
          target: user
            ? { type: "user", id: user.username, label: user.fullName }
            : undefined,
        })
      }
      const u = user!
      u.password = password
      const revoked = revokeSessions(db, id)
      record(db, ctx, {
        module: "users",
        action: "password_reset",
        summary: `Password reset for ${u.fullName}`,
        target: { type: "user", id: u.username, label: u.fullName },
        changes: [
          { field: "Password", from: "(hidden)", to: "(hidden, changed)" },
        ],
        metadata: { "Sessions revoked": revoked },
      })
      write(db)
    }),

  setAccess: (token: string | null, id: number, isActive: boolean) =>
    handle<User>((db) => {
      const me = authorize(db, token, "users:manage")
      const ctx: Ctx = { token, actor: toActor(me) }
      const user = db.users.find((u) => u.id === id)
      const action = isActive ? "access_restored" : "access_removed"
      try {
        if (!user) throw new ApiError(404, "User not found.")
        if (me.id === id)
          throw new ApiError(400, "You can't remove your own access.")
      } catch (err) {
        fail(db, ctx, err, {
          module: "users",
          action,
          summary: `${isActive ? "Restoring" : "Removing"} access for ${user?.fullName ?? `user #${id}`} failed`,
          target: user
            ? { type: "user", id: user.username, label: user.fullName }
            : undefined,
        })
      }
      const u = user!
      const before = u.isActive
      u.isActive = isActive
      const revoked = isActive ? 0 : revokeSessions(db, id)
      record(db, ctx, {
        module: "users",
        action,
        summary: `Access ${isActive ? "restored" : "removed"} for ${u.fullName}`,
        target: { type: "user", id: u.username, label: u.fullName },
        changes: [
          {
            field: "Status",
            from: before ? "Active" : "Access removed",
            to: isActive ? "Active" : "Access removed",
          },
        ],
        metadata: isActive ? undefined : { "Sessions revoked": revoked },
      })
      write(db)
      return publicUser(u)
    }),

  activity: (token: string | null, query: ActivityQuery) =>
    handle<ActivityPage>((db) => {
      authorize(db, token, "activity:view")
      const q = query.q?.trim().toLowerCase()
      const base = db.activity.filter((e) => {
        if (query.from && e.at < query.from) return false
        if (query.to && e.at > query.to) return false
        if (query.outcome && e.outcome !== query.outcome) return false
        if (q) {
          const hay = [
            e.summary,
            e.action,
            e.module,
            e.message,
            e.actor?.username,
            e.actor?.fullName,
            e.attemptedUsername,
            e.target?.id,
            e.target?.label,
            e.client.requestId,
            e.client.sessionId,
            e.client.ip,
            `#${e.id}`,
            ...Object.values(e.metadata ?? {}).map(String),
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
      const moduleCounts: Record<ActivityModule, number> = {
        auth: 0,
        stock: 0,
        shuttle: 0,
        users: 0,
      }
      for (const e of base) moduleCounts[e.module]++
      const filtered = (
        query.modules?.length
          ? base.filter((e) => query.modules!.includes(e.module))
          : base
      ).sort((a, b) => b.at.localeCompare(a.at) || b.id - a.id)
      const offset = query.offset ?? 0
      const limit = query.limit ?? 50
      return {
        items: filtered.slice(offset, offset + limit),
        total: filtered.length,
        moduleCounts,
      }
    }),
}

export const DEMO_ACCOUNTS = seed.users
  .filter((u) => u.username.startsWith("demo_"))
  .map((u) => ({
    username: u.username,
    password: u.password,
    role: u.role as User["role"],
  }))
