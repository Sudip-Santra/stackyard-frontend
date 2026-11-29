import { existsSync, readFileSync } from "node:fs"
import { defineConfig, devices } from "@playwright/test"

/**
 * Local convenience: read ./.env without overriding real environment
 * variables (the evaluator supplies everything via the environment).
 */
function loadDotEnv(path = ".env") {
  if (!existsSync(path)) return
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2]
  }
}
loadDotEnv()

const UI_BASE_URL = (process.env.UI_BASE_URL || process.env.BASE_URL || "http://127.0.0.1:5173").replace(/\/+$/, "")
const JSON_REPORT = process.env.PLAYWRIGHT_JSON_OUTPUT_FILE || "playwright-report/results.json"

/**
 * End-to-end tests against an already-running UI and API (the evaluator starts
 * both; there is deliberately no `webServer` here).
 *
 * Tests share one database, so they run serially (workers: 1) and each test
 * creates uniquely named data and cleans it up.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  timeout: 45_000,
  expect: { timeout: 7_000 },
  reporter: [["list"], ["json", { outputFile: JSON_REPORT }]],
  use: {
    baseURL: UI_BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 10_000,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
})
