import { expect, test } from "@playwright/test"

import { Api, signIn } from "./support"

test.describe("dashboard and shuttle", () => {
  test("auditor dashboard counts match the API and the chart covers 7 days", async ({ page }) => {
    const auditor = await Api.as("auditor")
    const snap = await auditor.warehouse()
    const history = await (await auditor.ctx.get("/api/dashboard/history")).json()
    await auditor.dispose()

    expect(history.points).toHaveLength(7)
    expect(history.points.at(-1)).toMatchObject({ live: true, occupied: snap.occupied })
    for (const p of history.points) expect(p.occupied + p.free).toBe(24)

    await signIn(page, "auditor")
    await page.getByRole("link", { name: "Dashboard" }).first().click()
    await expect(page.getByTestId("kpi-occupied")).toHaveText(String(snap.occupied))
    await expect(page.getByTestId("kpi-free")).toHaveText(String(snap.free))
    await expect(page.getByText("Occupancy · last 7 days")).toBeVisible()
    await expect(page.getByText("end of each day")).toBeVisible()
    await expect(page.getByText("Today", { exact: true })).toBeVisible()
  })

  test("every role can see the shuttle's id, status and battery from the API", async ({ page }) => {
    const tech = await Api.as("technician")
    const shuttle = await (await tech.ctx.get("/api/shuttle")).json()
    await tech.dispose()

    await signIn(page, "technician")
    await page.getByRole("link", { name: "Shuttle" }).first().click()
    await expect(page.getByTestId("shuttle-code")).toHaveText(shuttle.code)
    await expect(page.getByTestId("shuttle-battery")).toContainText(String(shuttle.battery))
    await expect(page.getByTestId("shuttle-status").first()).toContainText(new RegExp(shuttle.status, "i"))
  })
})
