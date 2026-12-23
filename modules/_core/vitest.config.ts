import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { configDefaults, defineConfig } from 'vitest/config'
import { writeTestWranglerConfig } from '../../scripts/cloudflare/test-wrangler-config/test-wrangler-config.mjs'
import { limitLocalTestWorkers } from '../../scripts/lib/local-test-workers/local-test-workers.mjs'

limitLocalTestWorkers()

// Node sets it; the Workers types this project uses do not declare it.
declare global {
  interface ImportMeta {
    dirname: string
  }
}

// server/use-cases/ and the integration tests of server/db/ run inside the Worker of apps/api, with its
// bindings and both databases migrated; the other layers run in jsdom. Paths are relative to this file: knip loads it from the repo root.
const api = `${import.meta.dirname}/../../apps/api`
const migrationsDir = `${import.meta.dirname}/../../packages/db/migrations`

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'core',
          environment: 'jsdom',
          include: ['src/{domain,i18n,server/db,app}/**/*.test.{ts,tsx}'],
          exclude: [...configDefaults.exclude, 'src/server/db/**/*.int.test.ts'],
          // A test's own finds wait up to 5 s (asyncUtilTimeout); the test needs room above that.
          testTimeout: 15_000,
        },
      },
      {
        plugins: [
          cloudflareTest({
            // wrangler.jsonc without its queue consumers: a test hands its batch to the consumer.
            wrangler: { configPath: writeTestWranglerConfig(api, 'core') },
            // The local per-IP limit is high for E2E, where every request comes from one IP.
            miniflare: {
              bindings: {
                TEST_GLOBAL_MIGRATIONS: await readD1Migrations(`${migrationsDir}/global.d1`),
                TEST_SHARD_MIGRATIONS: await readD1Migrations(`${migrationsDir}/shard.d1`),
                RATE_LIMIT_CODE_REQUESTS_PER_IP: '20',
              },
            },
          }),
        ],
        test: {
          name: 'core-api',
          include: ['src/server/use-cases/**/*.test.ts', 'src/server/db/**/*.int.test.ts'],
          setupFiles: [`${api}/test/setup.ts`],
        },
      },
    ],
  },
})
