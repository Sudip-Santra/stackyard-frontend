import { expect, test } from "@playwright/test"

import { credentials, signIn, type Role } from "./support"

const NAV: Record<Role, string[]> = {
  admin: ["Warehouse map", "Dashboard", "Shuttle", "Activity log", "Users"],
  auditor: ["Warehouse map", "Dashboard", "Shuttle", "Activity log"],
  technician: ["Warehouse map", "Shuttle"],
}
const ALL = ["Warehouse map", "Dashboard", "Shuttle", "Activity log", "Users"]

test.describe("authentication", () => {
  test("signed-out users are sent to the login page", async ({ page }) => {
    await page.goto("/dashboard")
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible()
  })

  test("wrong password shows the API error and stays signed out", async ({ page }) => {
    await page.goto("/login")
    await page.locator("#username").fill(credentials("admin").username)
    await page.locator("#password").fill("definitely-not-the-password")
    await page.getByRole("button", { name: "Sign in" }).click()
    await expect(page.getByRole("alert")).toHaveText("Incorrect username or password.")
    await expect(page).toHaveURL(/\/login$/)
  })

  for (const role of ["admin", "auditor", "technician"] as Role[]) {
    test(`${role} signs in and sees only their navigation`, async ({ page }) => {
      await signIn(page, role)
      const nav = page.getByRole("navigation", { name: "Main" }).first()
      for (const item of ALL) {
        const link = nav.getByRole("link", { name: item })
        if (NAV[role].includes(item)) await expect(link).toBeVisible()
        else await expect(link).toHaveCount(0)
      }
    })
  }

  test("session cookie is HttpOnly and survives a reload; sign-out ends it", async ({ page, context }) => {
    await signIn(page, "technician")
    const cookie = (await context.cookies()).find((c) => c.name === "sy_session")
    expect(cookie?.httpOnly).toBe(true)
    expect(await page.evaluate(() => document.cookie)).not.toContain("sy_session")

    await page.reload()
    await expect(page.locator('[data-location="A1"]')).toBeVisible()

    await page.getByTestId("user-menu").first().click()
    await page.getByTestId("sign-out").click()
    await expect(page).toHaveURL(/\/login$/)
    await page.goto("/")
    await expect(page).toHaveURL(/\/login$/)
  })
})
