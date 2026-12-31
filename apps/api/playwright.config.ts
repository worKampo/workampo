import { defineConfig, devices } from '@playwright/test'

const PERSIST = '.wrangler/e2e'
// Not 8787: `pnpm dev` uses it with other data.
const PORT = 8788
// HTTPS with wrangler's local certificate: the __Host- cookies are Secure, so the browser and
// Playwright's cookie API accept them only there, as in production.
const LOCAL_URL = `https://localhost:${PORT}`
// Smoke mode (@id:access-96-18): against a deployed environment, with no local server.
const deployedUrl = process.env.E2E_BASE_URL

export default defineConfig({
  testMatch: '**/*.e2e.ts',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  ...(process.env.CI && { workers: 1 }),
  reporter: [['html', { outputFolder: 'playwright-report', open: 'never' }], ['list']],
  use: {
    baseURL: deployedUrl ?? LOCAL_URL,
    ignoreHTTPSErrors: !deployedUrl,
    trace: 'retain-on-failure',
  },
  // The app's own suites (e2e/) and every module's scenarios (modules/*/e2e/acceptance/api/ and
  // modules/*/e2e/api/), as two projects so only those two folders are scanned. The cwd stays the app.
  projects: [
    { name: 'chromium', testDir: 'e2e', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'chromium-modules',
      testDir: '../../modules',
      testMatch: ['*/e2e/acceptance/api/**/*.e2e.ts', '*/e2e/api/**/*.e2e.ts'],
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  ...(!deployedUrl && {
    webServer: {
      command: [
        `node ../../scripts/db/local-data/local-data.mjs --persist-to ${PERSIST}`,
        `wrangler d1 migrations apply global-local --local --persist-to ${PERSIST}`,
        `wrangler d1 migrations apply shard-1-local --local --persist-to ${PERSIST}`,
        `node ../../scripts/db/seed/seed.mjs --persist-to ${PERSIST}`,
        `wrangler dev --local --ip localhost --local-protocol https --port ${PORT} --persist-to ${PERSIST} --var PUBLIC_BASE_URL:${LOCAL_URL}`,
      ].join(' && '),
      url: `${LOCAL_URL}/health`,
      ignoreHTTPSErrors: true,
      // A server already running skips the migrations and the seed above.
      reuseExistingServer: false,
      // Data made from zero applies every migration: some minutes on a slow disk.
      timeout: 420_000,
    },
  }),
})
