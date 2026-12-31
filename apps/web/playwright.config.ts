import { defineConfig, devices } from '@playwright/test'
import { buildVersion } from '../../scripts/build/spa-version/spa-version.mjs'

// The page journeys of the web run against the API Worker that serves it, like the API's own
// suite (apps/api/playwright.config.ts), on their own port and local state so both can run at once.
const API = '../api'
const PERSIST = '.wrangler/e2e-web'
// The journeys sign the seed accounts in many times, and the database (with its limit counters)
// outlives a run; the limits themselves are the API suite's to test.
const SIGN_IN_LIMITS = [
  'RATE_LIMIT_CODE_REQUESTS_PER_EMAIL:1000',
  'RATE_LIMIT_CODE_ATTEMPTS_PER_EMAIL:1000',
]
  .map((value) => `--var ${value}`)
  .join(' ')
const PORT = 8789
const LOCAL_URL = `https://localhost:${PORT}`
const deployedUrl = process.env.E2E_BASE_URL
// The same values the web build defines, so the Worker serves the version the SPA was built with.
const spa = deployedUrl ? undefined : buildVersion({ env: process.env })

export default defineConfig({
  testMatch: '**/*.e2e.ts',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  ...(process.env.CI && { workers: 1 }),
  reporter: [['html', { outputFolder: 'playwright-report', open: 'never' }], ['list']],
  use: {
    baseURL: deployedUrl ?? LOCAL_URL,
    ignoreHTTPSErrors: !deployedUrl,
    // With ignoreHTTPSErrors alone Chromium drops each connection to the local certificate and tries again;
    // at times it runs out of retries (ERR_TOO_MANY_RETRIES) and the page is left without its stylesheet.
    ...(!deployedUrl && { launchOptions: { args: ['--ignore-certificate-errors'] } }),
    trace: 'retain-on-failure',
  },
  // The app's own suites (e2e/) and every module's scenarios (modules/*/e2e/acceptance/web/ and
  // modules/*/e2e/web/), as two projects so only those two folders are scanned. The cwd stays the app.
  projects: [
    { name: 'chromium', testDir: 'e2e', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'chromium-modules',
      testDir: '../../modules',
      testMatch: ['*/e2e/acceptance/web/**/*.e2e.ts', '*/e2e/web/**/*.e2e.ts'],
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  ...(!deployedUrl && {
    webServer: {
      command: [
        `cd ${API}`,
        `node ../../scripts/db/local-data/local-data.mjs --persist-to ${PERSIST}`,
        `wrangler d1 migrations apply global-local --local --persist-to ${PERSIST}`,
        `wrangler d1 migrations apply shard-1-local --local --persist-to ${PERSIST}`,
        `node ../../scripts/db/seed/seed.mjs --persist-to ${PERSIST}`,
        `wrangler dev --local --ip localhost --local-protocol https --port ${PORT} --persist-to ${PERSIST} --var PUBLIC_BASE_URL:${LOCAL_URL} --var APP_VERSION:${spa?.version} --var APP_BUILD_DATE:${spa?.buildDate} ${SIGN_IN_LIMITS}`,
      ].join(' && '),
      url: `${LOCAL_URL}/health`,
      ignoreHTTPSErrors: true,
      reuseExistingServer: false,
      // Data made from zero applies every migration: some minutes on a slow disk.
      timeout: 420_000,
    },
  }),
})
