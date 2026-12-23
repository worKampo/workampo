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

// Relative to this file: Vitest runs from apps/api, knip loads the config from the repo root.
const migrationsDir = `${import.meta.dirname}/../../packages/db/migrations`
const globalMigrations = await readD1Migrations(`${migrationsDir}/global.d1`)
const shardMigrations = await readD1Migrations(`${migrationsDir}/shard.d1`)

export default defineConfig({
  plugins: [
    cloudflareTest({
      // wrangler.jsonc without its queue consumers: a test hands its batch to the consumer.
      wrangler: { configPath: writeTestWranglerConfig(import.meta.dirname, 'api') },
      // The local per-IP limit is high for E2E, where every request comes from one IP.
      miniflare: {
        bindings: {
          TEST_GLOBAL_MIGRATIONS: globalMigrations,
          TEST_SHARD_MIGRATIONS: shardMigrations,
          RATE_LIMIT_CODE_REQUESTS_PER_IP: '20',
        },
      },
    }),
  ],
  test: { exclude: [...configDefaults.exclude, 'e2e/**'], setupFiles: ['./test/setup.ts'] },
})
