import { expect, test } from "@playwright/test"

import { Api, cell, newPallet, signIn } from "./support"

/** Role restrictions are enforced by the API, and the UI reflects them. */
test.describe("role-based access", () => {
  test("auditor is read-only in the UI: details visible, no load or unload", async ({ page }) => {
    const admin = await Api.as("admin")
    const occupied = (await admin.warehouse()).pallets[0]?.location
    await admin.dispose()

    await signIn(page, "auditor")
    await expect(page.getByTestId("open-load")).toHaveCount(0)
    test.skip(!occupied, "no occupied location to inspect")
    await cell(page, occupied!).click()
    await expect(page.locator("[data-slot=side-panel]")).toContainText("Pallet number")
    await expect(page.getByTestId("unload-button")).toHaveCount(0)
  })

  test("auditor and technician are refused by the API for out-of-role actions", async () => {
    const auditor = await Api.as("auditor")
    const tech = await Api.as("technician")
    try {
      const [free] = await auditor.freeLocations()
      const occupied = (await auditor.warehouse()).pallets[0]?.location

      // Auditor: no stock operations, no user admin.
      expect((await auditor.load(newPallet({ location: free ?? "B2" }))).status()).toBe(403)
      if (occupied) expect((await auditor.unload(occupied)).status()).toBe(403)
      expect((await auditor.ctx.get("/api/users")).status()).toBe(403)
      // ...but can read the dashboard and activity log.
      expect((await auditor.ctx.get("/api/dashboard/history")).status()).toBe(200)
      expect((await auditor.ctx.get("/api/activity?limit=1")).status()).toBe(200)

      // Technician: no dashboard, activity log or user admin.
      expect((await tech.ctx.get("/api/dashboard")).status()).toBe(403)
      expect((await tech.ctx.get("/api/activity")).status()).toBe(403)
      expect((await tech.ctx.get("/api/users")).status()).toBe(403)
    } finally {
      await auditor.dispose()
      await tech.dispose()
    }
  })

  test("technician opening an admin page sees the 403 screen", async ({ page }) => {
    await signIn(page, "technician")
    await page.goto("/users")
    await expect(page.getByRole("heading", { name: "You don't have access to this page" })).toBeVisible()
    await expect(page.getByRole("main").getByText("Technician", { exact: true })).toBeVisible()
  })

  test("unknown routes show the 404 screen", async ({ page }) => {
    await signIn(page, "auditor")
    await page.goto("/no/such/page")
    await expect(page.getByRole("heading", { name: "This page isn't on the floor" })).toBeVisible()
    await page.getByRole("link", { name: "Back to warehouse map" }).click()
    await expect(page.locator('[data-location="A1"]')).toBeVisible()
  })
})
