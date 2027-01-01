import { defineConfig, devices } from "@playwright/test";

const localMakeup = process.env.E2E_LOCAL_MAKEUP === "1";

export default defineConfig({
  testDir: "./tests/e2e",
  grep: localMakeup ? /@local-makeup/ : undefined,
  grepInvert: localMakeup ? undefined : /@local-makeup/,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  timeout: 60_000,
  use: { baseURL: "http://127.0.0.1:3100", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      command: "node tests/fixtures/auth-server.mjs",
      url: "http://127.0.0.1:54329/health",
      reuseExistingServer: false,
    },
    {
      command: localMakeup
        ? "npm run dev -- --hostname 127.0.0.1 --port 3100"
        : "npm run build && npm run start -- --hostname 127.0.0.1 --port 3100",
      url: "http://127.0.0.1:3100",
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        NEXT_BUILD_DIR: ".next-test",
        NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54329",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test-publishable-key",
        ML_SERVICE_URL: localMakeup
          ? "http://localhost:54330/"
          : "http://127.0.0.1:54329/offline",
        ML_SERVICE_API_KEY: "local-makeup-test-key",
      },
    },
  ],
});
