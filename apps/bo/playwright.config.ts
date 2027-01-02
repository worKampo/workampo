import { defineConfig, devices } from '@playwright/test'
import { buildVersion } from '../../scripts/build/spa-version/spa-version.mjs'

// The journeys of the backoffice run against its own Worker, on their own port and local state, as the web's do
// (apps/web/playwright.config.ts). The databases are those of apps/api, which has their migrations.
const PERSIST = '.wrangler/e2e-bo'
// The journeys sign the same people in many times, and the database outlives a run.
const SIGN_IN_LIMITS = [
  'RATE_LIMIT_CODE_REQUESTS_PER_EMAIL:1000',
  'RATE_LIMIT_CODE_ATTEMPTS_PER_EMAIL:1000',
]
  .map((value) => `--var ${value}`)
  .join(' ')
const PORT = 8798
const LOCAL_URL = `https://localhost:${PORT}`
// The same values the build defines, so the Worker serves the version the pages were built with.
const spa = buildVersion({ env: process.env, dir: 'apps/bo' })

export default defineConfig({
  testDir: '../../modules',
  testMatch: '*/e2e/acceptance/bo/**/*.e2e.ts',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  ...(process.env.CI && { workers: 1 }),
  reporter: [['html', { outputFolder: 'playwright-report', open: 'never' }], ['list']],
  outputDir: 'test-results',
  use: {
    baseURL: LOCAL_URL,
    ignoreHTTPSErrors: true,
    // Without it Chromium drops each connection to the local certificate and tries again, as in the web's suite.
    launchOptions: { args: ['--ignore-certificate-errors'] },
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium-modules', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: [
      'cd ../api',
      `node ../../scripts/db/local-data/local-data.mjs --persist-to ${PERSIST}`,
      `wrangler d1 migrations apply global-local --local --persist-to ${PERSIST}`,
      `wrangler d1 migrations apply shard-1-local --local --persist-to ${PERSIST}`,
      `node ../../scripts/db/seed/seed.mjs --persist-to ${PERSIST}`,
      'cd ../bo',
      `wrangler dev --local --ip localhost --local-protocol https --port ${PORT} --persist-to ../api/${PERSIST} --var APP_VERSION:${spa.version} --var APP_BUILD_DATE:${spa.buildDate} ${SIGN_IN_LIMITS}`,
    ].join(' && '),
    url: `${LOCAL_URL}/health`,
    ignoreHTTPSErrors: true,
    reuseExistingServer: false,
    // Data made from zero applies every migration: some minutes on a slow disk.
    timeout: 420_000,
  },
})
