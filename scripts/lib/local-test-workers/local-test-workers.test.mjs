import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { limitLocalTestWorkers } from './local-test-workers.mjs'

const limited = (env) => {
  limitLocalTestWorkers(env)
  return env.VITEST_MAX_WORKERS
}

test('a local run gets 5 workers; CI keeps the default and a value set by hand wins', () => {
  assert.equal(limited({}), '5')
  assert.equal(limited({ CI: 'true' }), undefined)
  assert.equal(limited({ VITEST_MAX_WORKERS: '2' }), '2')
  assert.equal(limited({ CI: 'true', VITEST_MAX_WORKERS: '2' }), '2')
})

test('every Vitest config of the repo limits its local workers', () => {
  const files = execFileSync('git', ['ls-files', '*vitest.config.ts', '*vite.config.ts'], {
    encoding: 'utf8',
  })
  const configs = files.split('\n').filter(Boolean)
  assert.ok(configs.length > 0)
  const missing = configs.filter(
    (file) => !/^limitLocalTestWorkers\(\)$/m.test(readFileSync(file, 'utf8')),
  )
  assert.deepEqual(missing, [])
})

test('turbo passes the variable on, so a value set by hand reaches Vitest through pnpm check', () => {
  const turbo = JSON.parse(readFileSync('turbo.json', 'utf8'))
  assert.ok(turbo.globalPassThroughEnv.includes('VITEST_MAX_WORKERS'))
})
