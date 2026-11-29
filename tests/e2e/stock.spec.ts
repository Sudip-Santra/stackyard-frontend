import { expect, test } from "@playwright/test"

import { Api, cell, newPallet, signIn } from "./support"

/**
 * Load and unload through the UI as a technician, asserting both what the
 * user sees and what the API reports afterwards.
 */
test.describe("stock operations", () => {
  let api: Api
  const created: { location?: string; palletNumber: string }[] = []

  test.beforeAll(async () => {
    api = await Api.as("admin")
  })

  test.afterAll(async () => {
    for (const p of created) await api.unloadIfOurs(p.location, p.palletNumber)
    await api.dispose()
  })

  test("technician loads a pallet, inspects it, then unloads it to A1", async ({ page }) => {
    const [target] = await api.freeLocations()
    test.skip(!target, "warehouse is full")
    const pallet = newPallet({ location: target })
    created.push({ location: target, palletNumber: pallet.palletNumber })

    await signIn(page, "technician")
    await expect(cell(page, target)).toHaveAttribute("data-state", "free")

    // Load via the side panel.
    await page.getByTestId("open-load").click()
    await page.locator("#load-pallet-number").fill(pallet.palletNumber)
    await page.locator("#load-quantity").fill(String(pallet.quantity))
    await page.locator("#load-barcode").fill(pallet.barcode)
    await page.locator("#load-product").fill(pallet.product)
    await page.locator(`[role=radiogroup] [data-location="${target}"]`).click()
    await page.getByTestId("submit-load").click()

    await expect(page.getByText(`${pallet.palletNumber} stored at ${target}`)).toBeVisible()
    await expect(cell(page, target)).toHaveAttribute("data-state", "occupied")
    await expect(cell(page, target)).toContainText("Occupied")

    // Server state agrees.
    let snap = await api.warehouse()
    expect(snap.pallets).toContainEqual(expect.objectContaining({ palletNumber: pallet.palletNumber, location: target }))

    // Selecting the location shows its pallet details.
    await cell(page, target).click()
    const panel = page.locator("[data-slot=side-panel]")
    await expect(panel).toContainText(pallet.product)
    await expect(panel).toContainText(pallet.barcode)
    await expect(panel).toContainText(String(pallet.quantity))

    // Unload with confirmation.
    await page.getByTestId("unload-button").click()
    await expect(page.getByRole("alertdialog")).toContainText(`Unload ${pallet.palletNumber}?`)
    await page.getByTestId("confirm-action").click()
    await expect(page.getByText(`${pallet.palletNumber} returned to A1`)).toBeVisible()
    await expect(cell(page, target)).toHaveAttribute("data-state", "free")

    snap = await api.warehouse()
    expect(snap.pallets.map((p) => p.palletNumber)).not.toContain(pallet.palletNumber)
  })

  test("load form validates required fields before calling the API", async ({ page }) => {
    await signIn(page, "technician")
    await page.getByTestId("open-load").click()
    await page.getByTestId("submit-load").click()
    const panel = page.locator("[data-slot=side-panel]")
    await expect(panel).toContainText("Pallet number is required")
    await expect(panel).toContainText("Barcode is required")
    await expect(panel).toContainText("Quantity is required")
    await expect(panel).toContainText("Pick a destination")
  })

  test("duplicate pallet number is rejected by the server and shown on the field", async ({ page }) => {
    const [first, second] = await api.freeLocations()
    test.skip(!second, "need two free locations")
    const existing = newPallet({ location: first })
    expect((await api.load(existing)).status()).toBe(201)
    created.push({ location: first, palletNumber: existing.palletNumber })

    await signIn(page, "technician")
    await page.getByTestId("open-load").click()
    await page.locator("#load-pallet-number").fill(existing.palletNumber)
    await page.locator("#load-quantity").fill("5")
    await page.locator("#load-barcode").fill(newPallet().barcode)
    await page.locator("#load-product").fill("Duplicate attempt")
    await page.locator(`[role=radiogroup] [data-location="${second}"]`).click()
    await page.getByTestId("submit-load").click()

    const panel = page.locator("[data-slot=side-panel]")
    await expect(panel).toContainText("This pallet is already in stock")
    await expect(cell(page, second)).toHaveAttribute("data-state", "free")
  })

  test("occupied locations and A1 cannot be chosen as a destination", async ({ page }) => {
    const occupied = (await api.warehouse()).pallets[0]?.location
    test.skip(!occupied, "no occupied location to check")
    await signIn(page, "technician")
    await page.getByTestId("open-load").click()
    const picker = page.locator("[role=radiogroup]")
    await expect(picker.locator(`[data-location="${occupied}"]`)).toBeDisabled()
    await expect(picker.locator('[data-location="A1"]')).toBeDisabled()
  })
})
