import { defineConfig } from 'vitest/config'

// Pure files shared by the Worker and its clients: one node project.
export default defineConfig({
  test: {
    projects: [{ test: { name: 'protocol', environment: 'node', include: ['src/**/*.test.ts'] } }],
  },
})
