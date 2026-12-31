import assert from 'node:assert/strict'
import { test } from 'node:test'
import { d1Config } from '../db/_shared/d1.mjs'
import { deploy, parseArgs } from './deploy.mjs'
import { affectedWorkers, WORKERS } from './deploy.stale.mjs'
import { DEPLOYED, fakeIo, SAMPLE_CONFIG, SHA } from './deploy.test-support.mjs'
import { deployMessage } from './deploy.worker.mjs'

test('refuses without stg or prod', () => {
  assert.throws(() => parseArgs([]), /stg\|prod/)
  assert.throws(() => parseArgs(['local']), /stg\|prod/)
  assert.throws(() => parseArgs(['--all']), /stg\|prod/)
  assert.throws(() => parseArgs(['stg', '--force']), /Unknown argument/)
  assert.deepEqual(parseArgs(['stg']), { env: 'stg', all: false, allowStale: false })
  assert.deepEqual(parseArgs(['prod', '--all']), { env: 'prod', all: true, allowStale: false })
  assert.deepEqual(parseArgs(['stg', '--allow-stale']), {
    env: 'stg',
    all: false,
    allowStale: true,
  })
})

test('selects the Workers among the affected packages', () => {
  assert.deepEqual(affectedWorkers([], WORKERS), [])
  assert.deepEqual(affectedWorkers(['@workampo/api'], WORKERS), WORKERS)
  // Turbo's ...[sha] filter adds the dependents of a changed package.
  assert.deepEqual(affectedWorkers(['@workampo/domain', '@workampo/api'], WORKERS), WORKERS)
  assert.deepEqual(affectedWorkers(['@workampo/domain'], []), [])
})

test('deploy message carries the PR when the subject names one', () => {
  assert.equal(deployMessage(SHA, 'feat: deploy script (#12)'), '#12 a1b2c3d')
  assert.equal(deployMessage(SHA, 'chore: direct commit'), 'a1b2c3d')
  assert.equal(deployMessage(SHA, 'fix: see (#3) later'), 'a1b2c3d')
})

test('lists the D1 databases of one environment from wrangler.jsonc', () => {
  const namesOf = (env) => d1Config(SAMPLE_CONFIG, env).map((db) => db.database_name)

  assert.deepEqual(namesOf('stg'), ['global-stg', 'shard-1-stg'])
  assert.deepEqual(namesOf('prod'), ['global-prod'])
  assert.throws(() => namesOf('qa'), /env\.qa/)
})

test('docs-only diff deploys nothing', async () => {
  const { io, calls } = fakeIo({ affected: [] })
  assert.deepEqual(await deploy({ env: 'stg', all: false }, io), {
    workers: [],
    from: DEPLOYED,
    current: true,
  })
  assert.equal(calls.filter((c) => c.command === 'wrangler').length, 0)
  const turbo = calls.find((c) => c.command === 'turbo' && c.args[0] === 'ls')
  assert.ok(turbo.args.includes(`...[${DEPLOYED}...${SHA}]`))
})

test('unreachable /health and --all deploy everything without asking turbo', async () => {
  for (const [options, all] of [
    [{ deployed: null }, false],
    [{ affected: [] }, true],
  ]) {
    const { io, calls } = fakeIo(options)
    assert.deepEqual(await deploy({ env: 'stg', all }, io), {
      workers: WORKERS,
      from: '',
      current: true,
    })
    assert.equal(calls.filter((c) => c.command === 'turbo' && c.args[0] === 'ls').length, 0)
  }
})

test('a /health sha that is not a full lowercase SHA counts as no deployed SHA', async () => {
  const bad = ['master~3', DEPLOYED.toUpperCase(), 'ffffff', 123, `${DEPLOYED}\n`, {}, '']
  for (const deployed of bad) {
    const { io, calls } = fakeIo({ deployed })
    assert.deepEqual(await deploy({ env: 'stg', all: false }, io), {
      workers: WORKERS,
      from: '',
      current: true,
    })
    assert.equal(calls.filter((c) => c.command === 'turbo' && c.args[0] === 'ls').length, 0)
    assert.equal(calls.filter((c) => c.args.includes('cat-file')).length, 0)
  }
})

test('the Worker dependencies are built before the migrations and the dry run', async () => {
  const { io, calls } = fakeIo()

  await deploy({ env: 'prod', all: false }, io)

  const build = calls.findIndex(
    (c) => c.command === 'turbo' && c.args[0] === 'run' && c.args[1] === 'build',
  )
  assert.ok(build >= 0, 'turbo run build was not called')
  assert.deepEqual(calls[build].args, ['run', 'build', '--filter', '@workampo/api^...'])
  assert.ok(build < calls.findIndex((c) => c.command === 'wrangler'))
})

test('a failing dependency build stops the deploy before any migration', async () => {
  const { io, calls } = fakeIo()
  const run = io.run
  io.run = (command, args) => {
    if (command === 'turbo' && args[0] === 'run') throw new Error('build failed')
    return run(command, args)
  }

  await assert.rejects(deploy({ env: 'prod', all: false }, io), /build failed/)

  assert.ok(!calls.some((c) => c.command === 'wrangler'))
})

test('a real deploy migrates, builds, strips maps and deploys, always with --env', async () => {
  const { io, calls } = fakeIo()
  assert.deepEqual(await deploy({ env: 'prod', all: false }, io), {
    workers: WORKERS,
    from: DEPLOYED,
    current: true,
  })

  const all = calls.filter((c) => c.command === 'wrangler').map((c) => c.args)
  for (const args of all) assert.equal(args[args.indexOf('--env') + 1], 'prod', args.join(' '))
  // All but what it only reads from the database.
  const wrangler = all.filter((args) => !args.includes('--json'))
  assert.equal(wrangler.length, 3)
  assert.deepEqual(wrangler[0], [
    'd1',
    'migrations',
    'apply',
    'global-prod',
    '--env',
    'prod',
    '--remote',
  ])
  assert.ok(wrangler[1].includes('--dry-run'))
  const last = wrangler.at(-1)
  assert.equal(last[last.indexOf('--tag') + 1], SHA)
  assert.equal(last[last.indexOf('--message') + 1], '#12 a1b2c3d')
  assert.equal(last[last.indexOf('--var') + 1], `GIT_SHA:${SHA}`)
  assert.ok(!last.includes('--dry-run'))

  const order = calls.map((c) => c.command)
  assert.ok(order.indexOf('removeMaps') < order.lastIndexOf('wrangler'))
  // The bundle the dry run builds is checked for the fake identity provider before it goes out (ADR-0029).
  const dryRun = calls.findIndex((c) => c.command === 'wrangler' && c.args.includes('--dry-run'))
  const check = order.indexOf('assertNoFakeProvider')
  assert.ok(dryRun < check && check < order.lastIndexOf('wrangler'))
  assert.equal(calls.filter((c) => c.command === 'sentry-cli').length, 0)
})

test('uploads source maps with release = SHA when the Sentry token is set', async () => {
  const { io, calls } = fakeIo({
    env: { SENTRY_AUTH_TOKEN: 't', SENTRY_ORG: 'o', SENTRY_PROJECT: 'p' },
  })
  await deploy({ env: 'stg', all: false }, io)
  const sentry = calls.filter((c) => c.command === 'sentry-cli').map((c) => c.args)
  assert.deepEqual(sentry, [
    ['sourcemaps', 'inject', 'dist'],
    ['sourcemaps', 'upload', '--release', SHA, 'dist'],
  ])
  const order = calls.map((c) => c.command)
  assert.ok(order.lastIndexOf('sentry-cli') < order.indexOf('removeMaps'))
})
