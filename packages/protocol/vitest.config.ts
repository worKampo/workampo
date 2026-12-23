import { defineConfig } from 'vitest/config'
import { limitLocalTestWorkers } from '../../scripts/lib/local-test-workers/local-test-workers.mjs'

limitLocalTestWorkers()

// Pure files shared by the Worker and its clients: one node project.
export default defineConfig({
  test: {
    projects: [{ test: { name: 'protocol', environment: 'node', include: ['src/**/*.test.ts'] } }],
  },
})
