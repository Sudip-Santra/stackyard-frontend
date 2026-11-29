import { expect, test } from "@playwright/test"

import { Api, cell, newPallet, signIn } from "./support"

/**
 * Brief §3: changes made in another session must appear within five seconds.
 * The admin's map is open; a technician (separate session, via the API) loads
 * and then unloads a pallet. The map must reflect each change within 5 s.
 */
test("map shows another session's load and unload within five seconds", async ({ page }) => {
  const tech = await Api.as("technician")
  const [target] = await tech.freeLocations()
  test.skip(!target, "warehouse is full")
  const pallet = newPallet({ location: target })

  try {
    await signIn(page, "admin")
    await expect(cell(page, target)).toHaveAttribute("data-state", "free")

    expect((await tech.load(pallet)).status()).toBe(201)
    await expect(cell(page, target)).toHaveAttribute("data-state", "occupied", { timeout: 5_000 })

    expect((await tech.unload(target)).status()).toBe(200)
    await expect(cell(page, target)).toHaveAttribute("data-state", "free", { timeout: 5_000 })
  } finally {
    await tech.unloadIfOurs(target, pallet.palletNumber)
    await tech.dispose()
  }
})
