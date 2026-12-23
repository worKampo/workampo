import { defineConfig } from 'vitest/config'
import { limitLocalTestWorkers } from '../../scripts/lib/local-test-workers/local-test-workers.mjs'

limitLocalTestWorkers()

export default defineConfig({ test: { environment: 'jsdom', setupFiles: ['./test/setup.ts'] } })
