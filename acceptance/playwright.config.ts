import { defineConfig } from "@playwright/test";

/**
 * The stack is started by run.sh, never by Playwright: the shell trap owns the
 * teardown even when the runner crashes. Tests run in file order with one
 * worker because they replay one pilot game from P-01 to P-12.
 */
export default defineConfig({
  testDir: "./tests",
  timeout: 300_000,
  expect: { timeout: 20_000 },
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: true,
  reporter: [
    ["list"],
    ["json", { outputFile: "results/results.json" }],
  ],
  use: {
    baseURL: process.env.ACCEPTANCE_WEB_URL ?? "http://127.0.0.1:3310",
    locale: "es-MX",
    timezoneId: "America/Mexico_City",
    actionTimeout: 20_000,
    navigationTimeout: 45_000,
    trace: "retain-on-failure",
  },
});
