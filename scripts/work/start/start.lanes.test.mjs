// Ticket 450: two lanes of tickets in parallel (ADR-0093, ADR-0094): `start` picks a ticket folder,
// refuses a second ticket of the same lane and checks the order inside the ticket's lane only.
// Written before the code: every test is expected to fail until it exists.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inOrder, refusal, slashes, TICKET_DIR } from '../_shared/work-test-support.mjs'
import { BRANCH_15 } from '../test-support/fixtures.mjs'
import { start } from './start.mjs'
import { effects, orderResponses, prd, said, sub, TICKET } from './start.test-support.mjs'
import {
  CONFIG2,
  SETTINGS,
  TICKET2,
  TICKET2_DIR,
  technicalPrd,
  twoFoldersIo,
} from './start.two-folders.test-support.mjs'

const BRANCH_9 = 'feature/9-automation'
const BRANCH_8 = 'bugfix/8-fix-login'
// Ticket 15 is under PRD #12 (product lane). PRD #384 and #380 are technical, PRD #13 is product.
const PRDS = [prd(12), prd(13), technicalPrd(380), technicalPrd(384)]
const LANES = orderResponses({ openPrds: PRDS, subIssues: { 12: [sub(15)] } })
const go = async (overrides, { args = {}, ...folders } = {}) => {
  const io = twoFoldersIo({ ...LANES, ...overrides }, folders)
  const error = await refusal(async () =>
    start(io, { args: { numbers: [15], ...args }, config: CONFIG2 }),
  )
  return { io, error }
}
const added = (io) => effects(io).filter((c) => /worktree add|switch/.test(c))
const nothingDone = ({ io, error }) => {
  assert.ok(error, 'expected a refusal')
  assert.deepEqual(
    effects(io).filter((c) => !c.startsWith('git fetch')),
    [],
  )
  assert.deepEqual(io.writes, {})
  return error.message
}
const TECH_9 = { 9: { state: 'OPEN', prd: 384 } }
const PRODUCT_9 = { 9: { state: 'OPEN', prd: 13 } }

// Decision 5: which folder
test('start: with ticket occupied by a ticket of the other lane, ticket 15 goes to a missing ticket2', async () => {
  const { io, error } = await go({}, { ticket: { branch: BRANCH_9 }, occupants: TECH_9 })
  assert.equal(error, null)
  assert.ok(
    inOrder(effects(io), [`git worktree prune`, `git worktree add ${TICKET2} ${BRANCH_15}`]),
    effects(io).join('\n'),
  )
  assert.ok(!effects(io).some((c) => c.includes(`-C ${TICKET} `)), effects(io).join('\n'))
  assert.ok(slashes(said(io)).includes(TICKET2), said(io))
})

test('start: a free ticket whose issue is closed is the first free folder', async () => {
  const { io, error } = await go(
    {},
    { ticket: { branch: BRANCH_9 }, occupants: { 9: { state: 'CLOSED', prd: 384 } } },
  )
  assert.equal(error, null)
  assert.ok(effects(io).includes(`git -C ${TICKET} switch ${BRANCH_15}`), effects(io).join('\n'))
})

test('start: the folder already on the ticket branch is used, even when the other is free', async () => {
  const { io, error } = await go(
    {},
    { ticket: { branch: 'master' }, ticket2: { branch: BRANCH_15 } },
  )
  assert.equal(error, null)
  assert.ok(!added(io).length, added(io).join('\n'))
  assert.ok(Object.keys(io.writes).includes(`${TICKET2}/.work/PROGRESS.md`), Object.keys(io.writes))
})

test('start: a ticket already in a folder is not refused by the lane limit', async () => {
  const { error } = await go(
    {},
    { ticket: { branch: BRANCH_9 }, ticket2: { branch: BRANCH_15 }, occupants: PRODUCT_9 },
  )
  assert.equal(error, null)
})

test('start: run from a free ticket2 it uses that folder, not the first free one', async () => {
  const { io, error } = await go(
    {},
    { ticket: { branch: 'master' }, ticket2: { branch: 'master' }, from: TICKET2_DIR },
  )
  assert.equal(error, null)
  assert.ok(effects(io).includes(`git -C ${TICKET2} switch ${BRANCH_15}`), effects(io).join('\n'))
  assert.ok(!effects(io).some((c) => c.includes(`-C ${TICKET} `)))
})

test('start: run from an occupied ticket folder it uses the first free one instead', async () => {
  const { io, error } = await go(
    {},
    {
      ticket: { branch: BRANCH_9 },
      ticket2: { branch: 'master' },
      from: TICKET_DIR,
      occupants: TECH_9,
    },
  )
  assert.equal(error, null)
  assert.ok(effects(io).includes(`git -C ${TICKET2} switch ${BRANCH_15}`), effects(io).join('\n'))
})

test('start: a free folder with uncommitted changes is refused, never switched', async () => {
  const result = await go({}, { ticket: { branch: 'master', dirty: ' M a.mjs\n' } })
  assert.match(nothingDone(result), /uncommitted/)
})

// Decision 5: none free
test('start: with no free ticket folder it is refused naming each folder and its ticket', async () => {
  const result = await go(
    {},
    {
      ticket: { branch: BRANCH_9 },
      ticket2: { branch: BRANCH_8 },
      occupants: { ...TECH_9, 8: { state: 'OPEN', prd: 380 } },
    },
  )
  const message = nothingDone(result)
  assert.match(message, /\bticket\b[^\n]*#9/)
  assert.match(message, /\bticket2\b[^\n]*#8/)
})

// Decision 6: the lane limit
test('start: another open ticket of the same lane in a folder refuses it, naming the ticket, lane and folder', async () => {
  const result = await go({}, { ticket: { branch: BRANCH_9 }, occupants: PRODUCT_9 })
  assert.match(nothingDone(result), /#9 of the product lane is in progress in the folder ticket\b/)
})

test('start: another ticket of the same lane whose PR is open waits for review and does not refuse it', async () => {
  const lanes = orderResponses({ openPrds: PRDS, subIssues: { 12: [sub(15)] }, openPrs: [9] })
  const { io, error } = await go(lanes, { ticket: { branch: BRANCH_9 }, occupants: PRODUCT_9 })
  assert.equal(error, null)
  assert.ok(
    added(io).some((c) => c.includes(BRANCH_15)),
    effects(io).join('\n'),
  )
})

test('start: a started ticket entering a folder is refused when its PRD cannot be read', async () => {
  const result = await go(
    {
      [`gh api repos/${CONFIG2.github.repository}/issues/15/parent`]: new Error('HTTP 502'),
      'git for-each-ref': `${BRANCH_15}\n`,
    },
    { ticket: { branch: BRANCH_9 }, occupants: TECH_9 },
  )
  assert.match(nothingDone(result), /Refused: the lane of #15 cannot be checked: .*502/)
})

test('start: --out-of-order does not skip the lane limit', async () => {
  const result = await go(
    {},
    {
      ticket: { branch: BRANCH_9 },
      occupants: PRODUCT_9,
      args: { outOfOrder: 'the demo needs it' },
    },
  )
  assert.match(nothingDone(result), /#9 of the product lane is in progress/)
})

test('start: the lane limit names the folder ticket2 when that is the one in use', async () => {
  const result = await go(
    {},
    { ticket: { branch: 'master' }, ticket2: { branch: BRANCH_9 }, occupants: PRODUCT_9 },
  )
  assert.match(nothingDone(result), /#9 of the product lane is in progress in the folder ticket2/)
})

test('start: a ticket with no PRD is in the product lane', async () => {
  const result = await go(
    {
      'gh issue view 15': {
        number: 15,
        title: 'Invitar por email a los miembros',
        state: 'OPEN',
        labels: [{ name: 'size:M' }],
        body: '',
      },
    },
    { ticket: { branch: BRANCH_9 }, occupants: { 9: { state: 'OPEN', prd: null } } },
  )
  assert.match(nothingDone(result), /#9 of the product lane is in progress/)
})

// Decision 7: the order of the ticket's lane
test('start: an open blocker of the PRD that is a PRD of the other lane is not an order problem', async () => {
  const { io, error } = await go(
    orderResponses({
      openPrds: PRDS,
      subIssues: { 12: [sub(15)] },
      blockedBy: { 12: [380] },
    }),
    {},
  )
  assert.equal(error, null)
  assert.ok(effects(io).some((c) => c.startsWith('git branch --no-track')))
})

test('start: an open blocker of the PRD that is a PRD of the same lane is refused', async () => {
  const { error } = await go(
    orderResponses({
      openPrds: PRDS,
      subIssues: { 12: [sub(15)] },
      blockedBy: { 12: [13] },
    }),
    {},
  )
  assert.match(error?.message ?? '', /- PRD #12 is blocked by #13 \(open\)/)
})

test('start: an open blocker of the PRD that is no PRD at all is still an order problem', async () => {
  const { error } = await go(
    orderResponses({ openPrds: PRDS, subIssues: { 12: [sub(15)] }, blockedBy: { 12: [7] } }),
    {},
  )
  assert.match(error?.message ?? '', /- PRD #12 is blocked by #7 \(open\)/)
})

test('start: the Post-MVP rule stays global: an open MVP PRD of the other lane counts', async () => {
  const openPrds = [technicalPrd(380), prd(20, 'Post-MVP')]
  const { error } = await go(
    {
      'gh api repos/worKampo/workampo/issues/15/parent': '20\n',
      ...orderResponses({ openPrds, subIssues: { 20: [sub(15)] } }),
    },
    {},
  )
  assert.match(error?.message ?? '', /- PRD #20 is Post-MVP while MVP PRDs are open: #380$/m)
})

// Decision 12: the local settings
test('start: a folder it creates gets a copy of the main folder settings.local.json', async () => {
  const { io, error } = await go({}, { settings: SETTINGS })
  assert.equal(error, null)
  assert.equal(io.writes[`${TICKET}/.claude/settings.local.json`], SETTINGS)
})

test('start: a folder it switches gets the copy too', async () => {
  const { io } = await go({}, { ticket: { branch: 'master' }, settings: SETTINGS })
  assert.equal(io.writes[`${TICKET}/.claude/settings.local.json`], SETTINGS)
})

test('start: with no settings.local.json in the main folder it writes none', async () => {
  const { io, error } = await go({}, { ticket: { branch: 'master' } })
  assert.equal(error, null)
  assert.ok(effects(io).includes(`git -C ${TICKET} switch ${BRANCH_15}`))
  assert.ok(!Object.keys(io.writes).some((path) => path.endsWith('settings.local.json')))
})
