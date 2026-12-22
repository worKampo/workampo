// Ticket 450 decision 11: each ticket folder checks on its own ports, so two local checks never collide.
// Slot 0 (ticket and the main folder): app 8787, Vite 5173, inspector 9229. Slot 1 (ticket2): 8788, 5174, 9230.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MAIN, slashes, TICKET_DIR } from '../_shared/work-test-support.mjs'
import { CONFIG2 } from '../start/start.two-folders.test-support.mjs'
import { joined, runArgs } from './verify.checks.test-support.mjs'
import { run, verify } from './verify.mjs'
import {
  BRANCH,
  DATA,
  DATA2,
  HEAD,
  markOf,
  OLDER,
  TICKET,
  TICKET2,
  TICKET2_DIR,
  verifyIo,
} from './verify.test-support.mjs'

const verifyNine = (io, flags = { keepData: true }) =>
  verify(io, { args: { numbers: [9], ...flags }, config: CONFIG2 })
const runHere = (io, flags = { keepData: true }) => run(io, { ...runArgs(flags), config: CONFIG2 })
const checkMarks = (io) => Object.keys(io.writes).filter((path) => /workampo-check/.test(path))
const SECOND = { second: true, database: 'seeded' }

test('verify: runs in the folder that is on the ticket branch, ticket2 here, on app 8788 and inspector 9230', async () => {
  const io = verifyIo(SECOND)
  await verifyNine(io, { freshData: true })
  assert.ok(io.spawned[0].at(-1).startsWith(`${TICKET2}/`), io.spawned[0].join(' '))
  assert.match(io.spawned[0].join(' '), /--port 8788\b/)
  assert.match(io.spawned[0].join(' '), /--inspector-port 9230\b/)
  assert.match(io.spawned[0].join(' '), /--var PUBLIC_BASE_URL:http:\/\/localhost:8788(\s|$)/)
  assert.deepEqual(io.removed, [DATA2])
  assert.match(io.output.join('\n'), /Open the app at http:\/\/127\.0\.0\.1:8788\/$/m)
  assert.ok(!joined(io).some((c) => c.includes(`-C ${TICKET} `)), joined(io).join('\n'))
})

test('verify: the folder ticket keeps app 8787 and inspector 9229', async () => {
  const io = verifyIo({ database: 'seeded' })
  await verifyNine(io, { freshData: true })
  assert.ok(io.spawned[0].at(-1).startsWith(`${TICKET}/`))
  assert.match(io.spawned[0].join(' '), /--port 8787\b/)
  assert.match(io.spawned[0].join(' '), /--inspector-port 9229\b/)
  assert.match(io.spawned[0].join(' '), /--var PUBLIC_BASE_URL:http:\/\/localhost:8787(\s|$)/)
  assert.deepEqual(io.removed, [DATA])
})

test('verify: refused when no ticket folder is on the ticket branch, pointing at resume', async () => {
  const io = verifyIo({ folderBranch: 'feature/12-other', database: 'seeded' })
  await assert.rejects(verifyNine(io), /pnpm work resume 9/)
  assert.deepEqual(io.spawned, [])
})

test('run: from ticket2 it serves that folder on 8788, with its own database', async () => {
  const io = verifyIo({ ...SECOND, toplevel: TICKET2 })
  await runHere(io, { freshData: true })
  assert.deepEqual(io.removed, [DATA2])
  assert.ok(io.spawned[0].at(-1).startsWith(`${TICKET2}/`), io.spawned[0].join(' '))
  assert.match(io.spawned[0].join(' '), /--port 8788\b/)
  assert.match(io.output.join('\n'), /127\.0\.0\.1:8788/)
})

test('run: from the main folder it keeps the slot 0 ports', async () => {
  const main = slashes(MAIN)
  const io = verifyIo({ toplevel: main, folderBranch: 'master', database: 'seeded' })
  await runHere(io, { freshData: true })
  assert.match(io.spawned[0].join(' '), /--port 8787\b/)
  assert.match(io.spawned[0].join(' '), /--inspector-port 9229\b/)
})

test('verify --live in ticket2: Vite on 5174, its /api proxy pointed at app port 8788 through WORKAMPO_API_PORT', async () => {
  const io = verifyIo({ ...SECOND, serving: [], after: true })
  await verifyNine(io, { freshData: true, live: true })
  assert.equal(io.spawned.length, 2)
  assert.match(io.spawned[1].join(' '), /5174/)
  assert.equal(io.spawnedEnvs[1].WORKAMPO_API_PORT, '8788')
  assert.match(io.output.join('\n'), /Open the app at http:\/\/localhost:5174$/m)
})

test('verify --live in ticket sets WORKAMPO_API_PORT to 8787, never an inherited one', async () => {
  const io = verifyIo({ database: 'seeded', serving: [], after: true })
  io.env = { WORKAMPO_API_PORT: '8788' }
  await verifyNine(io, { freshData: true, live: true })
  assert.equal(io.spawnedEnvs[1].WORKAMPO_API_PORT, '8787')
})

test('run --live in ticket2 does the same', async () => {
  const io = verifyIo({ ...SECOND, toplevel: TICKET2, serving: [], after: true })
  await runHere(io, { freshData: true, live: true })
  assert.match(io.spawned[1].join(' '), /5174/)
  assert.equal(io.spawnedEnvs[1].WORKAMPO_API_PORT, '8788')
})

test('verify: a port taken by the other folder check does not stop this one, its own port does', async () => {
  const free = verifyIo({ ...SECOND, listening: [8787, 5173] })
  await verifyNine(free, { freshData: true, live: true })
  assert.equal(free.spawned.length, 2)
  for (const [listening, message] of [
    [[8788], /already listens on http:\/\/127\.0\.0\.1:8788/],
    [[5174], /already listens on http:\/\/localhost:5174/],
  ]) {
    const io = verifyIo({ ...SECOND, listening })
    await assert.rejects(verifyNine(io, { freshData: true, live: true }), message)
    assert.deepEqual(io.spawned, [])
  }
})

// The check mark: one per app port, in the shared git folder.
test('verify records its mark under the port of its folder: ticket 8787, ticket2 8788, never the other', async () => {
  const first = verifyIo({ database: 'seeded' })
  await verifyNine(first)
  assert.deepEqual(checkMarks(first), [markOf(8787)])
  assert.deepEqual(JSON.parse(first.writes[markOf(8787)]), {
    number: 9,
    branch: BRANCH,
    commit: HEAD,
    dir: TICKET_DIR,
  })
  const second = verifyIo(SECOND)
  await verifyNine(second)
  assert.deepEqual(checkMarks(second), [markOf(8788)])
  assert.deepEqual(JSON.parse(second.writes[markOf(8788)]), {
    number: 9,
    branch: BRANCH,
    commit: HEAD,
    dir: TICKET2_DIR,
  })
})

test('run records its mark under the port of the folder it runs from', async () => {
  const io = verifyIo({ ...SECOND, toplevel: TICKET2 })
  await runHere(io)
  assert.deepEqual(checkMarks(io), [markOf(8788)])
})

test('verify --pull in ticket2 reads the mark of port 8788', async () => {
  const running = { number: 9, branch: BRANCH, commit: OLDER, dir: TICKET2_DIR }
  const io = verifyIo({
    ...SECOND,
    serving: [true],
    after: true,
    running,
    markAt: markOf(8788),
  })
  await verifyNine(io, { pull: true })
  assert.deepEqual([io.removed, io.spawned, io.writes], [[], [], {}])
  const diff = joined(io).find((c) => / diff /.test(` ${c} `))
  assert.ok(diff?.startsWith(`git -C ${TICKET2} `), joined(io).join('\n'))
  assert.ok(diff.includes(OLDER))
})

test('verify --pull in ticket2 does not read the mark of port 8787, the other folder check', async () => {
  const running = { number: 9, branch: BRANCH, commit: OLDER, dir: TICKET2_DIR }
  const io = verifyIo({ ...SECOND, serving: [true], after: true, running, markAt: markOf(8787) })
  await assert.rejects(verifyNine(io, { pull: true }), /unknown/)
})

test('verify --pull in ticket reads the mark of port 8787', async () => {
  const running = { number: 9, branch: BRANCH, commit: OLDER, dir: TICKET }
  const io = verifyIo({
    database: 'seeded',
    serving: [true],
    after: true,
    running,
    markAt: markOf(8787),
  })
  await verifyNine(io, { pull: true })
  assert.deepEqual([io.removed, io.spawned, io.writes], [[], [], {}])
})
