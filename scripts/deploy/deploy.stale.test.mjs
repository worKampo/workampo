import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deploy, githubOutput } from './deploy.mjs'
import { WORKERS } from './deploy.stale.mjs'
import { DEPLOYED, deploysOf, fakeIo, SHA } from './deploy.test-support.mjs'

const TIP = 'cccccccccccccccccccccccccccccccccccccccc'

test('HEAD at the tip of master deploys without asking turbo about later commits', async () => {
  const { io, calls } = fakeIo()
  assert.deepEqual(await deploy({ env: 'prod', all: true }, io), {
    workers: WORKERS,
    from: '',
    current: true,
  })
  assert.ok(calls.some((c) => c.args[0] === 'fetch'))
  assert.ok(!calls.some((c) => ['ls-remote', 'merge-base'].includes(c.args[0])))
  // With --all nothing asks turbo which Workers changed; a later-commit query would show up here.
  assert.ok(!calls.some((c) => c.command === 'turbo' && c.args[0] === 'ls'))
  assert.equal(deploysOf(calls).length, 2)
})

test('later commits on master that affect no Worker do not make the run stale', async () => {
  const { io, calls } = fakeIo({ tip: TIP, affectedAfter: [] })
  assert.deepEqual(await deploy({ env: 'prod', all: false }, io), {
    workers: WORKERS,
    from: DEPLOYED,
    current: true,
  })
  // The tip is read from the ref this fetch wrote, never from a separate ls-remote.
  assert.deepEqual(calls.find((c) => c.args[0] === 'fetch').args, [
    'fetch',
    '--no-tags',
    'origin',
    '+refs/heads/master:refs/deploy/master-tip',
  ])
  assert.ok(
    calls.some((c) => c.args[1] === '--verify' && c.args[2] === 'refs/deploy/master-tip^{commit}'),
  )
  assert.ok(!calls.some((c) => c.args[0] === 'ls-remote'))
  assert.ok(calls.some((c) => c.command === 'turbo' && c.args.includes(`...[${SHA}...${TIP}]`)))
  assert.equal(deploysOf(calls).length, 2)
})

test('a later commit on master that affects a Worker makes the run stale, on every path', async () => {
  for (const [options, all] of [
    [{}, false],
    [{ deployed: null }, false],
    [{}, true],
  ]) {
    const { io, calls } = fakeIo({ ...options, tip: TIP, affectedAfter: ['@workampo/api'] })
    assert.deepEqual(await deploy({ env: 'prod', all }, io), { workers: [], from: '' })
    assert.ok(!calls.some((c) => c.command === 'wrangler'))
  }
})

test('a SHA that is not on master is stale', async () => {
  const { io, calls } = fakeIo({ tip: TIP, onMaster: false })
  assert.deepEqual(await deploy({ env: 'prod', all: true }, io), { workers: [], from: '' })
  assert.ok(!calls.some((c) => c.command === 'wrangler'))
})

test('a master tip the fetch cannot resolve fails instead of guessing', async () => {
  const { io } = fakeIo({ tip: TIP })
  const run = io.run
  io.run = (command, args) => {
    if (args[1] === '--verify') throw new Error('fatal: Needed a single revision')
    return run(command, args)
  }
  await assert.rejects(deploy({ env: 'prod', all: true }, io), /single revision/)
})

test('a shallow clone fails instead of calling every run stale', async () => {
  const { io, calls } = fakeIo({ tip: TIP, shallow: true })
  await assert.rejects(deploy({ env: 'prod', all: true }, io), /shallow.*fetch-depth: 0/)
  assert.ok(!calls.some((c) => c.args[0] === 'merge-base' || c.command === 'wrangler'))
})

test('a git error in merge-base fails; only exit code 1 means not on master', async () => {
  const { io, calls } = fakeIo({ tip: TIP, onMaster: false, mergeBaseStatus: 128 })
  await assert.rejects(deploy({ env: 'prod', all: true }, io), /exit 128/)
  assert.ok(!calls.some((c) => c.command === 'wrangler'))
})

test('--allow-stale deploys even when a later commit affects a Worker', async () => {
  const { io, calls } = fakeIo({ tip: TIP, affectedAfter: ['@workampo/api'] })
  assert.deepEqual(await deploy({ env: 'prod', all: true, allowStale: true }, io), {
    workers: WORKERS,
    from: '',
    current: false,
  })
  assert.ok(!calls.some((c) => ['ls-remote', 'fetch'].includes(c.args[0])))
  assert.equal(calls.filter((c) => c.command === 'wrangler').length, 3)
})

const githubOutputOf = async (options, io) => githubOutput(await deploy(options, io))

// ADR-0092: a current run (the staleness check ran and passed) closes its tickets on staging,
// whether it deployed a Worker or not.
test('--allow-stale skips the staleness check, so it never outputs current=true', async () => {
  for (const [options, deployed] of [
    [{ affected: [] }, false],
    [{}, true],
  ]) {
    const { io } = fakeIo(options)
    assert.equal(
      await githubOutputOf({ env: 'stg', all: false, allowStale: true }, io),
      `deployed=${deployed}\nfrom=${DEPLOYED}\n`,
    )
  }
})

test('E1: a current run with no Worker affected outputs current=true', async () => {
  const { io } = fakeIo({ affected: [] })
  assert.equal(
    await githubOutputOf({ env: 'stg', all: false }, io),
    `deployed=false\nfrom=${DEPLOYED}\ncurrent=true\n`,
  )
})

test('E1: later master commits that affect no Worker keep the run current', async () => {
  const { io } = fakeIo({ affected: [], tip: TIP, affectedAfter: [] })
  assert.equal(
    await githubOutputOf({ env: 'stg', all: false }, io),
    `deployed=false\nfrom=${DEPLOYED}\ncurrent=true\n`,
  )
})

test('E2: a current run that deploys a Worker also outputs current=true', async () => {
  for (const [options, all, from] of [
    [{}, false, DEPLOYED],
    [{ deployed: null }, false, ''],
    [{ affected: [] }, true, ''],
    [{ tip: TIP, affectedAfter: [] }, false, DEPLOYED],
  ]) {
    const { io } = fakeIo(options)
    assert.equal(
      await githubOutputOf({ env: 'stg', all }, io),
      `deployed=true\nfrom=${from}\ncurrent=true\n`,
      JSON.stringify(options),
    )
  }
})

test('no run outputs the old observe=none', async () => {
  const { io } = fakeIo({ affected: [] })
  assert.doesNotMatch(await githubOutputOf({ env: 'stg', all: false }, io), /observe=/)
  assert.equal(
    githubOutput({ workers: [], from: '', current: true }),
    'deployed=false\nfrom=\ncurrent=true\n',
  )
})

test('E4: a stale run outputs nothing new, even with no Worker affected', async () => {
  for (const options of [
    { affected: [], tip: TIP, affectedAfter: ['@workampo/api'] },
    { affected: [], tip: TIP, onMaster: false },
  ]) {
    const { io } = fakeIo(options)
    assert.equal(await githubOutputOf({ env: 'stg', all: false }, io), 'deployed=false\nfrom=\n')
  }
})
