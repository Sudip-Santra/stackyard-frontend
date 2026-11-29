/**
 * Shared helpers for the end-to-end suite.
 *
 * - Credentials come only from EVAL_* environment variables (never hard-coded).
 * - `Api` drives the real API directly for setup, cleanup and backend-only
 *   assertions (e.g. "the server refuses this even if the UI were bypassed").
 * - Test data uses a unique `PW-` / `pw.` prefix so runs never collide.
 */
import { expect, request, type APIRequestContext, type Page } from "@playwright/test"

export type Role = "admin" | "auditor" | "technician"

export const UI_BASE_URL = (process.env.UI_BASE_URL || process.env.BASE_URL || "http://127.0.0.1:5173").replace(/\/+$/, "")
export const API_BASE_URL = (
  process.env.API_BASE_URL ||
  process.env.VITE_API_BASE_URL ||
  process.env.REACT_APP_API_BASE_URL ||
  "http://127.0.0.1:8000"
).replace(/\/+$/, "")

export function credentials(role: Role) {
  const prefix = `EVAL_${role.toUpperCase()}`
  const username = process.env[`${prefix}_USERNAME`]
  const password = process.env[`${prefix}_PASSWORD`]
  if (!username || !password) throw new Error(`Set ${prefix}_USERNAME and ${prefix}_PASSWORD for the e2e suite.`)
  return { username, password }
}

export const uniqueId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase()

export function newPallet(overrides: Partial<PalletInput> = {}): PalletInput {
  const id = uniqueId()
  return {
    palletNumber: `PW-${id}`,
    barcode: `PW${id}`.replace(/[^A-Z0-9]/g, "").slice(0, 32),
    product: `E2E cartons ${id}`,
    quantity: 25,
    location: "",
    ...overrides,
  }
}

export interface PalletInput {
  palletNumber: string
  barcode: string
  product: string
  quantity: number
  location: string
}

/* ------------------------------------------------------------------ */
/* UI helpers                                                         */
/* ------------------------------------------------------------------ */

export async function signIn(page: Page, role: Role) {
  const { username, password } = credentials(role)
  await page.goto("/login")
  await page.locator("#username").fill(username)
  await page.locator("#password").fill(password)
  await page.getByRole("button", { name: "Sign in" }).click()
  await expect(page.locator('[data-location="A1"]')).toBeVisible()
}

export const cell = (page: Page, code: string) => page.locator(`[role=grid] [data-location="${code}"]`)

/* ------------------------------------------------------------------ */
/* API helper                                                         */
/* ------------------------------------------------------------------ */

export class Api {
  private constructor(readonly ctx: APIRequestContext) {}

  /** Signs in through the real login endpoint; the context keeps the session cookie. */
  static async as(role: Role): Promise<Api> {
    const ctx = await request.newContext({
      baseURL: API_BASE_URL,
      // Cookie-authenticated writes must name a trusted origin (CSRF check);
      // the API's own origin is always trusted.
      extraHTTPHeaders: { Origin: API_BASE_URL },
    })
    const res = await ctx.post("/api/auth/login", { data: credentials(role) })
    expect(res.status(), `login as ${role}`).toBe(200)
    return new Api(ctx)
  }

  async warehouse() {
    const res = await this.ctx.get("/api/warehouse")
    expect(res.ok()).toBeTruthy()
    return (await res.json()) as {
      pallets: { palletNumber: string; location: string }[]
      occupied: number
      free: number
    }
  }

  /** Free storage locations right now, in floor order. */
  async freeLocations(): Promise<string[]> {
    const taken = new Set((await this.warehouse()).pallets.map((p) => p.location))
    const codes = [1, 2, 3, 4, 5].flatMap((r) => ["A", "B", "C", "D", "E"].map((c) => `${c}${r}`))
    return codes.filter((c) => c !== "A1" && !taken.has(c))
  }

  load(input: PalletInput) {
    return this.ctx.post("/api/warehouse/load", { data: input })
  }

  unload(location: string) {
    return this.ctx.post(`/api/warehouse/locations/${location}/unload`)
  }

  /** Cleanup: unload whatever is at `location` if it is one of our test pallets. */
  async unloadIfOurs(location: string | undefined, palletNumber: string) {
    if (!location) return
    const snap = await this.warehouse()
    if (snap.pallets.some((p) => p.location === location && p.palletNumber === palletNumber)) {
      await this.unload(location)
    }
  }

  dispose() {
    return this.ctx.dispose()
  }
}
