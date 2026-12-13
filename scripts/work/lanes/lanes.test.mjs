// Ticket 450 decisions 1 to 5: the lane of a PRD, and which ticket folders are occupied or free.
// Written before lanes.mjs exists: it is loaded inside each test, and every test is expected to fail.
import assert from 'node:assert/strict'
import { CONFIG2, foldersOf, TICKET2, TICKET2_DIR } from '../start/two-folders.test-support.mjs'
import { fakeIo } from '../test-support/fake-io.mjs'
import { itFails } from '../test-support/it-fails.mjs'
import { slashes, TICKET_DIR } from '../work-test-support.mjs'

// A variable path: knip resolves a literal one and fails on the missing file. T2 turns it into a static import.
const LANES_MODULE = './lanes.mjs'
const lanes = () => import(LANES_MODULE)
const label = (name) => ({ name })
const TECHNICAL = { number: 380, labels: [label('type:prd'), label('lane:technical')] }
const PRODUCT = { number: 12, labels: [label('type:prd')] }

// Decisions 1 and 2: the lane
itFails('laneOfPrd: a PRD with the label lane:technical is technical', async () => {
  const { laneOfPrd } = await lanes()
  assert.equal(laneOfPrd(TECHNICAL), 'technical')
})

itFails('laneOfPrd: any other PRD is in the product lane', async () => {
  const { laneOfPrd } = await lanes()
  assert.equal(laneOfPrd(PRODUCT), 'product')
  assert.equal(laneOfPrd({ number: 13, labels: [] }), 'product')
  assert.equal(laneOfPrd({ number: 13 }), 'product')
})

itFails('laneOfPrd: no PRD (a ticket with none) is the product lane', async () => {
  const { laneOfPrd } = await lanes()
  assert.equal(laneOfPrd(null), 'product')
  assert.equal(laneOfPrd(undefined), 'product')
})

itFails('LANES: technical first, then product', async () => {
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

itFails(
  'readFolders: a folder on a feature branch of an open issue is occupied by that ticket',
  async () => {
    assert.deepEqual(
      await read({ ticket: { branch: 'feature/9-automation' }, occupants: OPEN(9) }),
      [
        { name: 'ticket', ticket: 9 },
        { name: 'ticket2', ticket: null },
      ],
    )
  },
)

itFails('readFolders: a bugfix branch counts like a feature branch', async () => {
  assert.deepEqual(await read({ ticket2: { branch: 'bugfix/8-fix-login' }, occupants: OPEN(8) }), [
    { name: 'ticket', ticket: null },
    { name: 'ticket2', ticket: 8 },
  ])
})

itFails(
  'readFolders: free when missing, on no ticket branch, or its ticket is closed',
  async () => {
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
  },
)

itFails(
  'readFolders: each folder keeps its name, its path and its branch, ticket first',
  async () => {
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
  },
)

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

itFails('chooseFolder: the folder already on the ticket branch wins over a free one', async () => {
  const on = folder({ name: 'ticket2', dir: TICKET2, ticket: 9 })
  assert.equal(await choose([FIRST, on], { branch: on.branch, from: FIRST.dir }), on)
})

itFails('chooseFolder: else the folder it runs from, when it is free', async () => {
  assert.equal(await choose([FIRST, SECOND], { branch: 'feature/15-x', from: TICKET2 }), SECOND)
})

itFails('chooseFolder: else the first free one in order', async () => {
  const busy = folder({ name: 'ticket', dir: slashes(TICKET_DIR), ticket: 9 })
  assert.equal(await choose([busy, SECOND], { branch: 'feature/15-x', from: busy.dir }), SECOND)
  assert.equal(await choose([FIRST, SECOND], { branch: 'feature/15-x', from: '/elsewhere' }), FIRST)
})

itFails('chooseFolder: none free is refused naming each folder and its ticket', async () => {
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
