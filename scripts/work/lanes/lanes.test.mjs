// Ticket 450 decisions 1 to 5: the lane of a PRD, and which ticket folders are occupied or free.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { slashes, TICKET_DIR } from '../_shared/work-test-support.mjs'
import {
  CONFIG2,
  foldersOf,
  TICKET2,
  TICKET2_DIR,
} from '../start/start.two-folders.test-support.mjs'
import { fakeIo } from '../test-support/fake-io.mjs'
import * as lanesModule from './lanes.mjs'

const lanes = async () => lanesModule
const label = (name) => ({ name })
const TECHNICAL = { number: 380, labels: [label('type:prd'), label('lane:technical')] }
const PRODUCT = { number: 12, labels: [label('type:prd')] }

// Decisions 1 and 2: the lane
test('laneOfPrd: a PRD with the label lane:technical is technical', async () => {
  const { laneOfPrd } = await lanes()
  assert.equal(laneOfPrd(TECHNICAL), 'technical')
})

test('laneOfPrd: any other PRD is in the product lane', async () => {
  const { laneOfPrd } = await lanes()
  assert.equal(laneOfPrd(PRODUCT), 'product')
  assert.equal(laneOfPrd({ number: 13, labels: [] }), 'product')
  assert.equal(laneOfPrd({ number: 13 }), 'product')
})

test('laneOfPrd: no PRD (a ticket with none) is the product lane', async () => {
  const { laneOfPrd } = await lanes()
  assert.equal(laneOfPrd(null), 'product')
  assert.equal(laneOfPrd(undefined), 'product')
})

test('LANES: technical first, then product', async () => {
  const { LANES } = await lanes()
  assert.deepEqual(LANES, ['technical', 'product'])
})

// Decision 4: occupied and free
const read = async (folders) => {
  const { readFolders } = await lanes()
  const { responses, files } = foldersOf(folders)
  const io = fakeIo(responses, { files })
  return readFolders(io, { config: CONFIG2 }).map(({ name, ticket }) => ({ name, ticket }))
}
const OPEN = (number) => ({ [number]: { state: 'OPEN', prd: 384 } })

test('readFolders: a folder on a feature branch of an open issue is occupied by that ticket', async () => {
  assert.deepEqual(await read({ ticket: { branch: 'feature/9-automation' }, occupants: OPEN(9) }), [
    { name: 'ticket', ticket: 9 },
    { name: 'ticket2', ticket: null },
  ])
})

test('readFolders: a bugfix branch counts like a feature branch', async () => {
  assert.deepEqual(await read({ ticket2: { branch: 'bugfix/8-fix-login' }, occupants: OPEN(8) }), [
    { name: 'ticket', ticket: null },
    { name: 'ticket2', ticket: 8 },
  ])
})

test('readFolders: free when missing, on no ticket branch, or its ticket is closed', async () => {
  assert.deepEqual(
    await read({
      ticket: { branch: 'feature/9-automation' },
      ticket2: { branch: 'master' },
      occupants: { 9: { state: 'CLOSED', prd: 384 } },
    }),
    [
      { name: 'ticket', ticket: null },
      { name: 'ticket2', ticket: null },
    ],
  )
  assert.deepEqual(await read({}), [
    { name: 'ticket', ticket: null },
    { name: 'ticket2', ticket: null },
  ])
})

test('readFolders: each folder keeps its name, its path and its branch, ticket first', async () => {
  const { readFolders } = await lanes()
  const { responses, files } = foldersOf({
    ticket: { branch: 'feature/9-automation' },
    ticket2: { branch: 'master' },
    occupants: OPEN(9),
  })
  const found = readFolders(fakeIo(responses, { files }), { config: CONFIG2 })
  assert.deepEqual(
    found.map((f) => [f.name, slashes(f.dir), f.branch]),
    [
      ['ticket', slashes(TICKET_DIR), 'feature/9-automation'],
      ['ticket2', slashes(TICKET2_DIR), 'master'],
    ],
  )
})

// Fail closed: a ticket folder whose ticket or PRD cannot be read is never free nor in a lane.
const readWith = async (folders, overrides) => {
  const { readFolders } = await lanes()
  const { responses, files } = foldersOf(folders)
  const io = fakeIo({ ...responses, ...overrides }, { files })
  return readFolders(io, { config: CONFIG2 })
}
const PARENT_9 = `gh api repos/${CONFIG2.github.repository}/issues/9/parent`
const ON_9 = { ticket: { branch: 'feature/9-automation' } }

test('readFolders: the PRD of an occupant comes from its parent, a 404 is "no parent"', async () => {
  const [first] = await readWith({ ...ON_9, occupants: OPEN(9) }, {})
  assert.equal(first.prd, 384)
  const [none] = await readWith({ ...ON_9, occupants: { 9: { state: 'OPEN', prd: null } } }, {})
  assert.equal(none.ticket, 9)
  assert.equal(none.prd, null)
})

test('readFolders: a failed read of the occupant PRD is an error, never the product lane', async () => {
  await assert.rejects(
    readWith({ ...ON_9, occupants: OPEN(9) }, { [PARENT_9]: new Error('HTTP 502: Bad Gateway') }),
    (error) => {
      assert.match(error.message, /^The PRD of #9, in the ticket folder ticket \(/)
      assert.match(error.message, /\(HTTP 502: Bad Gateway\): its lane is unknown/)
      return true
    },
  )
})

test('readFolders: a ticket branch whose issue cannot be read names the folder, its branch and what to do', async () => {
  await assert.rejects(
    readWith(ON_9, { 'gh issue view 9': new Error('GraphQL: Could not resolve to an issue') }),
    (error) => {
      assert.match(error.message, /^The ticket folder ticket \(/)
      assert.match(error.message, /is on feature\/9-automation, but #9 cannot be read/)
      assert.match(error.message, /Could not resolve to an issue/)
      assert.match(error.message, /switch that folder to another branch, or fix the read\.$/)
      return true
    },
  )
})

// Decision 5: the choice
const folder = ({ name, dir, ticket = null, branch = ticket ? `feature/${ticket}-x` : null }) => ({
  name,
  dir,
  branch,
  ticket,
})
const FIRST = folder({ name: 'ticket', dir: slashes(TICKET_DIR), branch: 'master' })
const SECOND = folder({ name: 'ticket2', dir: TICKET2, branch: 'master' })
const choose = async (folders, options) => (await lanes()).chooseFolder(folders, options)

test('chooseFolder: the folder already on the ticket branch wins over a free one', async () => {
  const on = folder({ name: 'ticket2', dir: TICKET2, ticket: 9 })
  assert.equal(await choose([FIRST, on], { branch: on.branch, from: FIRST.dir }), on)
})

test('chooseFolder: else the folder it runs from, when it is free', async () => {
  assert.equal(await choose([FIRST, SECOND], { branch: 'feature/15-x', from: TICKET2 }), SECOND)
})

test('chooseFolder: else the first free one in order', async () => {
  const busy = folder({ name: 'ticket', dir: slashes(TICKET_DIR), ticket: 9 })
  assert.equal(await choose([busy, SECOND], { branch: 'feature/15-x', from: busy.dir }), SECOND)
  assert.equal(await choose([FIRST, SECOND], { branch: 'feature/15-x', from: '/elsewhere' }), FIRST)
})

test('chooseFolder: none free is refused naming each folder and its ticket', async () => {
  const busy = [
    folder({ name: 'ticket', dir: slashes(TICKET_DIR), ticket: 9 }),
    folder({ name: 'ticket2', dir: TICKET2, ticket: 8 }),
  ]
  await assert.rejects(
    async () => choose(busy, { branch: 'feature/15-x', from: busy[0].dir }),
    (error) => {
      assert.match(error.message, /\bticket\b[^\n]*#9/)
      assert.match(error.message, /\bticket2\b[^\n]*#8/)
      return true
    },
  )
})

// The lane of a PRD number, shared by start and status.
const PRD_API = (number) => `gh api repos/${CONFIG2.github.repository}/issues/${number}`

test('readPrdLane: no PRD is the product lane, with no read', () => {
  const io = fakeIo({})
  assert.equal(lanesModule.readPrdLane(io, { config: CONFIG2, prd: null, openPrds: [] }), 'product')
  assert.deepEqual(io.calls, [])
})

test('readPrdLane: an open PRD already read gives its lane, with no read', () => {
  const io = fakeIo({})
  const openPrds = [TECHNICAL, PRODUCT]
  assert.equal(lanesModule.readPrdLane(io, { config: CONFIG2, prd: 380, openPrds }), 'technical')
  assert.equal(lanesModule.readPrdLane(io, { config: CONFIG2, prd: 12, openPrds }), 'product')
  assert.deepEqual(io.calls, [])
})

test('readPrdLane: a PRD not among the open ones is read with its own labels', () => {
  const io = fakeIo({
    [PRD_API(379)]: '["type:prd","lane:technical"]\n',
    [PRD_API(11)]: '["type:prd"]\n',
  })
  const read = (prd) => lanesModule.readPrdLane(io, { config: CONFIG2, prd, openPrds: [PRODUCT] })
  assert.equal(read(379), 'technical')
  assert.equal(read(11), 'product')
  assert.ok(io.calls.every((call) => call.join(' ').endsWith('--jq [.labels[].name]')))
})

test('readPrdLane: a failed read throws, so each caller decides to refuse or to warn', () => {
  const io = fakeIo({ [PRD_API(379)]: new Error('HTTP 502: Bad Gateway') })
  assert.throws(
    () => lanesModule.readPrdLane(io, { config: CONFIG2, prd: 379, openPrds: [] }),
    /HTTP 502/,
  )
})
