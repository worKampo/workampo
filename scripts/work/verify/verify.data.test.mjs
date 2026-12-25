import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TICKET_DIR } from '../_shared/work-test-support.mjs'
import { CONFIG } from '../test-support/fixtures.mjs'
import { joined, movesFolder, runArgs, untouched } from './verify.checks.test-support.mjs'
import { run, verify } from './verify.mjs'
import {
  BRANCH,
  DATA,
  GLOBAL,
  HEAD,
  MARK,
  OLDER,
  SHARD,
  TICKET,
  verifyIo,
  WORK_LOG,
} from './verify.test-support.mjs'

test('verify --fresh-data: deletes the verify database, migrates, seeds, then the app, its URL and list', async () => {
  const io = verifyIo({ database: 'seeded', comments: { issue: [WORK_LOG] } })
  await verify(io, { args: { numbers: [9], freshData: true }, config: CONFIG })
  const calls = joined(io)
  assert.deepEqual(io.removed, [DATA])
  const migrations = calls.filter((c) => c.includes('d1 migrations apply'))
  assert.equal(migrations.length, 2)
  assert.ok(migrations.every((c) => c.includes('--local --persist-to') && c.endsWith(DATA)))
  const install = calls.indexOf('pnpm install --config.confirm-modules-purge=false')
  const landingBuild = calls.indexOf('pnpm --filter @workampo/marketing build')
  const webBuild = calls.indexOf('pnpm --filter @workampo/web build')
  const seed = calls.findIndex((c) => c.includes('scripts/db/seed/seed.mjs --persist-to'))
  assert.ok(
    install >= 0 && install < landingBuild && landingBuild < webBuild && webBuild < seed,
    calls.join('\n'),
  )
  assert.ok(Object.keys(io.writes).some((path) => path === `${DATA}/.seeded`))
  assert.equal(io.spawned.length, 1)
  assert.match(
    io.spawned[0].join(' '),
    /wrangler\.js dev --local --ip 127\.0\.0\.1 --port 8787 --persist-to .*\.wrangler\/verify/,
  )
  assert.ok(!calls.some((c) => c.startsWith('xdg-open')), 'no browser by default')
  const out = io.output.join('\n')
  assert.match(out, /Open the app at http:\/\/127\.0\.0\.1:8787\/$/m)
  assert.match(out, /Stop it with: kill 4242/)
  assert.match(out, /From the "Work log" comment by workampo-agents\[bot\]:[\s\S]*Open \/health/)
})

test('verify and run: --open opens the app, never /health; --live opens Vite', async () => {
  const opened = (io) => joined(io).filter((c) => c.startsWith('xdg-open'))
  const cases = [
    [
      { open: true },
      ['xdg-open http://127.0.0.1:8787/'],
      /Open the app at http:\/\/127\.0\.0\.1:8787\/$/m,
    ],
    [
      { open: true, live: true },
      ['xdg-open http://localhost:5173'],
      /Open the app at http:\/\/localhost:5173$/m,
    ],
    [{ live: true }, [], /Open the app at http:\/\/localhost:5173$/m],
  ]
  for (const [flags, expected, printed] of cases) {
    const io = verifyIo({ serving: [], after: true })
    await verify(io, { args: { numbers: [9], freshData: true, ...flags }, config: CONFIG })
    assert.deepEqual(opened(io), expected)
    assert.match(io.output.join('\n'), printed)

    const again = verifyIo({ serving: [], after: true })
    await run(again, runArgs({ freshData: true, ...flags }))
    assert.deepEqual(opened(again), expected)
    assert.match(again.output.join('\n'), printed)
  }
  const dry = verifyIo({ serving: [] })
  await verify(dry, {
    args: { numbers: [9], freshData: true, dryRun: true, open: true },
    config: CONFIG,
  })
  assert.match(dry.output.join('\n'), /Would run: xdg-open http:\/\/127\.0\.0\.1:8787\/$/m)
})

test('verify --keep-data: keeps the database, applies only missing migrations and does not seed', async () => {
  const io = verifyIo({
    database: 'seeded',
    applied: { global: GLOBAL.slice(0, 2), shard: SHARD },
  })
  await verify(io, { args: { numbers: [9], keepData: true }, config: CONFIG })
  const calls = joined(io)
  assert.deepEqual(io.removed, [])
  assert.equal(calls.filter((c) => c.includes('d1 migrations apply')).length, 2)
  assert.ok(!calls.some((c) => c.includes('scripts/db/seed/seed.mjs')))
  assert.match(io.output.join('\n'), /only new migrations are applied, no seed/)
})

test('verify --keep-data keeps the database of another ticket: the mark is not a refusal', async () => {
  const io = verifyIo({
    database: 'seeded',
    running: { number: 12, branch: 'feature/12-invite-by-email', commit: OLDER, dir: TICKET },
  })
  await verify(io, { args: { numbers: [9], keepData: true }, config: CONFIG })
  assert.deepEqual(io.removed, [])
  assert.ok(!joined(io).some((c) => c.includes('scripts/db/seed/seed.mjs')))
  assert.equal(io.spawned.length, 1)
  assert.deepEqual(JSON.parse(io.writes[MARK]), {
    number: 9,
    branch: BRANCH,
    commit: HEAD,
    dir: TICKET_DIR,
  })
  assert.deepEqual(movesFolder(io), [])
})

test('verify --keep-data with no complete database from a previous run refuses and says to use --fresh-data', async () => {
  for (const database of ['unseeded', 'none']) {
    const io = verifyIo({ database, applied: { global: [], shard: [] } })
    await assert.rejects(
      verify(io, { args: { numbers: [9], keepData: true }, config: CONFIG }),
      (error) => {
        assert.match(error.message, /No complete database/)
        assert.match(error.message, /pnpm work verify 9 --fresh-data/)
        return true
      },
    )
    untouched(io)
  }
})

test('verify --keep-data refuses a kept database with migrations the branch does not have', async () => {
  const io = verifyIo({
    database: 'seeded',
    applied: { global: [...GLOBAL, '0099_from_another_ticket.sql'], shard: SHARD },
  })
  await assert.rejects(
    verify(io, { args: { numbers: [9], keepData: true }, config: CONFIG }),
    (error) => {
      assert.match(error.message, /0099_from_another_ticket/)
      assert.match(error.message, /--fresh-data/)
      return true
    },
  )
  const calls = joined(io)
  assert.deepEqual(io.removed, [])
  assert.ok(
    !calls.some((c) => c.includes('d1 migrations apply') || c.includes('scripts/db/seed/seed.mjs')),
  )
  assert.deepEqual(io.spawned, [])
})

test('verify --keep-data: a migration that fails on the kept data says to use --fresh-data', async () => {
  const io = verifyIo({ database: 'seeded' })
  const run = io.run
  // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
  io.run = (command, args, options) => {
    if (args?.includes('migrations') && args.includes('apply')) {
      io.calls.push([command, ...args])
      throw new Error('NOT NULL constraint failed')
    }
    return run(command, args, options)
  }
  await assert.rejects(
    verify(io, { args: { numbers: [9], keepData: true }, config: CONFIG }),
    /does not apply to the kept data \(NOT NULL constraint failed\)[\s\S]*--fresh-data/,
  )
  assert.deepEqual(io.removed, [])
  assert.deepEqual(io.spawned, [])
})

test('verify --live also starts the web dev server in the background, with its log and stop hint', async () => {
  const io = verifyIo({ serving: [], after: true })
  await verify(io, { args: { numbers: [9], freshData: true, live: true }, config: CONFIG })
  const spawned = io.spawned.map((s) => s.join(' '))
  assert.equal(spawned.length, 2, spawned.join('\n'))
  assert.ok(spawned.some((s) => /wrangler\.js dev /.test(s)))
  // --strictPort: Vite never moves to another port, where the wait would accept another server.
  const web = io.spawned.find((s) =>
    s.join(' ').includes('pnpm --filter @workampo/web dev --strictPort'),
  )
  assert.ok(web, spawned.join('\n'))
  assert.equal(web.at(-1), TICKET)
  const out = io.output.join('\n')
  assert.match(out, /kill[^\n]*4242/)
  assert.match(out, /kill[^\n]*4243/)
  assert.ok((out.match(/\S+\.log\b/g) ?? []).length >= 2, out)

  const plain = verifyIo()
  await verify(plain, { args: { numbers: [9], freshData: true }, config: CONFIG })
  assert.ok(!plain.spawned.some((s) => s.join(' ').includes('@workampo/web dev')))
})
