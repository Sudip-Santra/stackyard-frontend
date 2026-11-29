import { expect, request, test } from "@playwright/test"

import { API_BASE_URL, Api, signIn, uniqueId } from "./support"

/**
 * Admin creates a user through the UI, the new account can sign in, then the
 * admin removes its access and the account can no longer sign in.
 * The user is left with access removed (the app keeps accounts for the audit
 * trail; there is no delete).
 */
test("admin creates a user, then removes their access", async ({ page }) => {
  const username = `pw.${uniqueId().toLowerCase()}`
  const password = `pw-${uniqueId()}-secret`
  const login = async () => {
    const ctx = await request.newContext({ baseURL: API_BASE_URL })
    const res = await ctx.post("/api/auth/login", { data: { username, password } })
    await ctx.dispose()
    return res.status()
  }

  await signIn(page, "admin")
  await page.getByRole("link", { name: "Users" }).first().click()
  await page.getByTestId("add-user").click()
  // Admins can only grant Auditor or Technician (admin accounts come from setup).
  await expect(page.locator("[data-role]")).toHaveCount(2)
  await expect(page.locator('[data-role="admin"]')).toHaveCount(0)
  await page.locator("#u-fullname").fill("Playwright Person")
  await page.locator("#u-username").fill(username)
  await page.locator('[data-role="technician"]').click()
  await page.locator("#u-password").fill(password)
  await page.getByTestId("submit-user").click()

  await expect(page.getByText("Playwright Person added")).toBeVisible()
  const row = page.locator(`[data-username="${username}"]`)
  await expect(row).toContainText("Technician")
  expect(await login()).toBe(200)

  // Remove access from the user's side panel, with confirmation.
  await page.keyboard.press("Escape")
  await row.click()
  await page.getByTestId("toggle-access").click()
  await page.getByTestId("confirm-action").click()
  await expect(page.getByText("Access removed", { exact: true }).first()).toBeVisible()
  await expect(row).toContainText("Removed")
  expect(await login()).toBe(403)

  // The API shows the same state.
  const admin = await Api.as("admin")
  const users = await (await admin.ctx.get("/api/users")).json()
  await admin.dispose()
  expect(users).toContainEqual(expect.objectContaining({ username, isActive: false, role: "technician" }))
})
