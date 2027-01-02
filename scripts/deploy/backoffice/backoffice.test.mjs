import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deploy } from '../deploy.mjs'
import { backofficeUrl } from '../deploy.stale.mjs'
import { DEPLOYED, deploysOf, fakeIo, SHA } from '../deploy.test-support.mjs'
import { deployBackoffice } from './backoffice.mjs'

const URL = 'https://bo.example.com'
const TIP = 'cccccccccccccccccccccccccccccccccccccccc'

function backofficeIo({ served = DEPLOYED, affected = ['@workampo/bo'], healthy = true } = {}) {
  const { io, calls } = fakeIo({
    affected,
    env: { SENTRY_AUTH_TOKEN: 't', SENTRY_ORG: 'o', SENTRY_PROJECT: 'p' },
  })
  const smokes = []
  return {
    calls,
    smokes,
    io: {
      ...io,
      backofficeUrl: (env) => (env === 'stg' ? URL : undefined),
      servedSha: async () => served,
      smoke: async (...args) => {
        smokes.push(args)
        return healthy
      },
    },
  }
}

test('a change of the backoffice publishes it alone, and checks that it serves it', async () => {
  const { io, calls, smokes } = backofficeIo()

  assert.equal(await deployBackoffice({ env: 'stg' }, io), true)

  const build = calls.find((c) => c.command === 'turbo' && c.args[0] === 'run')
  assert.deepEqual(build.args, ['run', 'build', '--filter', '@workampo/bo'])
  const [dryRun, real] = deploysOf(calls)
  assert.ok(dryRun.args.includes('--dry-run') && dryRun.args.includes('dist/worker'))
  assert.equal(real.args[1], 'dist/worker/index.js')
  assert.equal(real.args[real.args.indexOf('--env') + 1], 'stg')
  assert.match(real.options.cwd, /apps[\\/]bo$/)
  assert.deepEqual(smokes, [[URL, SHA]])
  // Its bundle is checked and its source maps are taken out where it is.
  for (const command of ['assertNoFakeProvider', 'removeMaps'])
    assert.match(calls.find((c) => c.command === command).args[0], /bo[\\/]dist[\\/]worker$/)
  for (const { args } of calls.filter((c) => c.command === 'sentry-cli'))
    assert.equal(args.at(-1), 'dist/worker')
})

test('it never touches the databases: the deploy of the app migrates them', async () => {
  const { io, calls } = backofficeIo({ served: null })

  await deployBackoffice({ env: 'stg' }, io)

  assert.ok(!calls.some((c) => c.command === 'wrangler' && c.args[0] === 'd1'))
})

test('with no change of it nothing is published', async () => {
  const { io, calls, smokes } = backofficeIo({ affected: ['@workampo/api'] })

  assert.equal(await deployBackoffice({ env: 'stg' }, io), false)

  assert.deepEqual([deploysOf(calls), smokes], [[], []])
})

test('the first time, and with --all, it is published without asking what changed', async () => {
  for (const [options, all] of [
    [{ served: null, affected: [] }, false],
    [{ affected: [] }, true],
  ]) {
    const { io } = backofficeIo(options)
    assert.equal(await deployBackoffice({ env: 'stg', all }, io), true)
  }
})

test('production has no backoffice yet, not even with --all', async () => {
  const { io, calls } = backofficeIo()

  assert.equal(await deployBackoffice({ env: 'prod', all: true }, io), false)

  assert.deepEqual(calls, [])
  assert.equal(backofficeUrl('prod'), undefined)
  assert.match(backofficeUrl('stg'), /^https:\/\/bo-stg\./)
})

test('a backoffice that does not answer ends the run in red', async () => {
  const { io } = backofficeIo({ healthy: false })

  await assert.rejects(deployBackoffice({ env: 'stg' }, io), /does not serve/)
})

test('a later commit on master that changes only the backoffice makes the run stale too', async () => {
  const { io } = fakeIo({ tip: TIP, affectedAfter: ['@workampo/bo'] })

  assert.deepEqual(await deploy({ env: 'stg', all: false }, io), { workers: [], from: '' })
})
