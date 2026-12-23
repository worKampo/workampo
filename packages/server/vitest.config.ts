import { cloudflareTest } from '@cloudflare/vitest-plugin'
import { configDefaults, defineConfig } from 'vitest/config'
import { limitLocalTestWorkers } from '../../scripts/lib/local-test-workers/local-test-workers.mjs'

limitLocalTestWorkers()

// The platform runs in any app's Worker, so its tests run in their own: no wrangler file of apps/,
// only the bindings they need. Unit tests run in node; *.int.test.ts in the Workers runtime.
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'server',
          environment: 'node',
          include: ['src/**/*.test.ts'],
          exclude: [...configDefaults.exclude, 'src/**/*.int.test.ts'],
        },
      },
      {
        plugins: [
          cloudflareTest({
            miniflare: {
              compatibilityDate: '2026-11-10',
              compatibilityFlags: ['nodejs_compat'],
              d1Databases: ['DB_GLOBAL', 'DB_SHARD_1'],
              // A binding that exists and is not a database, as in apps/api/wrangler.jsonc.
              kvNamespaces: ['LANDINGS'],
            },
          }),
        ],
        test: {
          name: 'server-workers',
          include: ['src/**/*.int.test.ts'],
        },
      },
    ],
  },
})
