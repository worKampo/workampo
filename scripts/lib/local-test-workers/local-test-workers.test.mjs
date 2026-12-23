import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, relative } from 'node:path'
import { test } from 'node:test'
import { limitLocalTestWorkers } from './local-test-workers.mjs'

const limited = (env, argv = []) => {
  limitLocalTestWorkers(env, argv)
  return env.VITEST_MAX_WORKERS
}

test('a local run gets 5 workers; CI keeps the default and a value set by hand wins', () => {
  assert.equal(limited({}), '5')
  assert.equal(limited({ CI: 'true' }), undefined)
  assert.equal(limited({ VITEST_MAX_WORKERS: '2' }), '2')
  assert.equal(limited({ CI: 'true', VITEST_MAX_WORKERS: '2' }), '2')
})

test('a number of workers asked for in the command wins', () => {
  const asked = [
    '--maxWorkers=1',
    '--max-workers',
    '--no-file-parallelism',
    '--fileParallelism=false',
  ]
  for (const option of asked)
    assert.equal(limited({}, ['vitest', 'run', option]), undefined, option)
  assert.equal(limited({}, ['vitest', 'run', 'max-workers.test.ts']), '5')
})

test('every workspace that runs Vitest has a config, and it limits its local workers', () => {
  // git also lists the files deleted on disk, as in the pre-commit's staged copy
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' })
    .split('\n')
    .filter((file) => existsSync(file))
  const workspaces = files
    .filter((file) => /^(apps|packages|modules)\/[^/]+\/package\.json$/.test(file))
    .filter((file) => /\bvitest\b/.test(JSON.parse(readFileSync(file, 'utf8')).scripts?.test))
    .map((file) => dirname(file))
  assert.ok(workspaces.length > 0)

  const missing = workspaces.filter((dir) => {
    const config = files.find((file) => /^vite(st)?\.config\.ts$/.test(relative(dir, file)))
    return !config || !/^limitLocalTestWorkers\(\)$/m.test(readFileSync(config, 'utf8'))
  })
  assert.deepEqual(missing, [])
})

test('turbo passes the variable on, so a value set by hand reaches Vitest through pnpm check', () => {
  const turbo = JSON.parse(readFileSync('turbo.json', 'utf8'))
  assert.ok(turbo.globalPassThroughEnv.includes('VITEST_MAX_WORKERS'))
})
