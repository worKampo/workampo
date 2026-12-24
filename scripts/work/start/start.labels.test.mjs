// `start` refuses a ticket of the product session (`owner:product`) and lets a `parallel`
// one start out of the order of the chain.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { joined, refusal } from '../_shared/work-test-support.mjs'
import { writeCalls } from '../test-support/fake-io.mjs'
import { BRANCH_15, CONFIG, ISSUE_15 } from '../test-support/fixtures.mjs'
import { start } from './start.mjs'
import {
  effects,
  orderResponses,
  prd,
  productSub,
  said,
  startIo,
  sub,
} from './start.test-support.mjs'
import { CONFIG2, twoFoldersIo } from './start.two-folders.test-support.mjs'

const R = CONFIG.github.repository
const labelled = (...names) => ({
  'gh issue view 15': {
    ...ISSUE_15,
    labels: [...ISSUE_15.labels, ...names.map((name) => ({ name }))],
  },
})
const run = async (overrides = {}, args = {}) => {
  const io = startIo(overrides)
  const error = await refusal(async () =>
    start(io, { args: { numbers: [15], ...args }, config: CONFIG }),
  )
  return { io, error }
}
const createsBranch = (io) => effects(io).some((c) => c.startsWith('git branch --no-track'))
const nothingDone = (io) => {
  assert.deepEqual(writeCalls(io), [])
  assert.deepEqual(effects(io), [])
  assert.deepEqual(io.writes, {})
}

test('start refuses an owner:product ticket, saying it is of the product session', async () => {
  const { io, error } = await run(labelled('owner:product'))
  assert.match(error?.message ?? '', /Refused: #15 is a ticket of the product session/)
  assert.match(error.message, /pnpm work close 15/)
  nothingDone(io)
})

test('start: neither --out-of-order, parallel nor an existing branch lets an owner:product ticket in', async () => {
  const cases = [
    [labelled('owner:product'), { outOfOrder: 'the demo needs it' }],
    [labelled('owner:product', 'parallel'), {}],
    [{ ...labelled('owner:product'), 'git for-each-ref': `${BRANCH_15}\n` }, {}],
  ]
  for (const [overrides, args] of cases) {
    const { io, error } = await run(overrides, args)
    assert.match(error?.message ?? '', /of the product session/)
    nothingDone(io)
  }
})

test('start: an earlier owner:product sub-issue is not an order problem', async () => {
  const ok = await run(orderResponses({ subIssues: { 12: [productSub(13), sub(15)] } }))
  assert.equal(ok.error, null)
  assert.ok(createsBranch(ok.io))
  const other = await run(orderResponses({ subIssues: { 12: [productSub(13), sub(14), sub(15)] } }))
  assert.match(other.error?.message ?? '', /earlier sub-issues of PRD #12 are open: #14$/m)
})

test('start: a PRD with only owner:product tickets open does not block the next one', async () => {
  const order = { openPrds: [prd(10), prd(11), prd(12)], blockedBy: { 12: [11], 11: [10] } }
  const subIssues = { 10: [productSub(101)], 11: [productSub(111)], 12: [sub(15)] }
  const ok = await run(orderResponses({ ...order, subIssues }))
  assert.equal(ok.error, null)
  assert.ok(createsBranch(ok.io))
  // What blocks the PRD that waits for product still blocks the one after it.
  const held = await run(orderResponses({ ...order, subIssues: { ...subIssues, 10: [sub(101)] } }))
  assert.match(held.error?.message ?? '', /- PRD #12 is blocked by #10 \(open\)/)
  assert.doesNotMatch(held.error.message, /#11/)
})

test('start: a blocker PRD with no open ticket still blocks: it has to be closed', async () => {
  const { error } = await run(
    orderResponses({
      openPrds: [prd(11), prd(12)],
      blockedBy: { 12: [11] },
      subIssues: { 11: [productSub(111, 'closed')], 12: [sub(15)] },
    }),
  )
  assert.match(error?.message ?? '', /- PRD #12 is blocked by #11 \(open\)/)
})

test('start: a cycle of blockers still blocks, even through PRDs that wait only for product', async () => {
  const cycles = [
    { blockedBy: { 12: [11], 11: [12] }, subIssues: { 11: [productSub(111)], 12: [sub(15)] } },
    {
      blockedBy: { 12: [11], 11: [10], 10: [11] },
      subIssues: { 10: [productSub(101)], 11: [productSub(111)], 12: [sub(15)] },
    },
  ]
  for (const order of cycles) {
    const { io, error } = await run(
      orderResponses({ openPrds: [prd(10), prd(11), prd(12)], ...order }),
    )
    assert.match(error?.message ?? '', /- PRD #12 is blocked by #/)
    nothingDone(io)
  }
})

test('start: a blocker met twice, by two paths, is cleared or named once', async () => {
  const order = { openPrds: [prd(9), prd(10), prd(11), prd(12)] }
  const blockedBy = { 12: [10, 11], 10: [9], 11: [9] }
  const subIssues = { 10: [productSub(101)], 11: [productSub(111)], 12: [sub(15)] }
  const cleared = await run(
    orderResponses({ ...order, blockedBy, subIssues: { ...subIssues, 9: [productSub(91)] } }),
  )
  assert.equal(cleared.error, null)
  assert.ok(createsBranch(cleared.io))
  const held = await run(
    orderResponses({ ...order, blockedBy, subIssues: { ...subIssues, 9: [sub(91)] } }),
  )
  assert.equal(held.error?.message.match(/is blocked by #9/g)?.length, 1)
})

test('start: as in next, only a PRD of the same chain is passed over for product', async () => {
  const [unordered] = CONFIG.work.unorderedPrds
  for (const blocker of [prd(unordered), prd(11, 'Post-MVP')]) {
    const { io, error } = await run(
      orderResponses({
        openPrds: [blocker, prd(12)],
        blockedBy: { 12: [blocker.number] },
        subIssues: { [blocker.number]: [productSub(111)], 12: [sub(15)] },
      }),
    )
    assert.match(error?.message ?? '', new RegExp(`- PRD #12 is blocked by #${blocker.number} `))
    nothingDone(io)
  }
})

const OUT_OF_CHAIN = orderResponses({
  openPrds: [prd(11), prd(12)],
  blockedBy: { 12: [11] },
  subIssues: { 11: [sub(111)], 12: [sub(13), sub(15)] },
})

test('start: a parallel ticket starts out of the order of the chain, and says what it skips', async () => {
  const { io, error } = await run({ ...OUT_OF_CHAIN, ...labelled('parallel') })
  assert.equal(error, null)
  assert.ok(createsBranch(io))
  assert.match(said(io), /#15 is parallel: it starts out of order/)
  assert.match(said(io), /- PRD #12 is blocked by #11 \(open\)/)
  assert.match(said(io), /- earlier sub-issues of PRD #12 are open: #13/)
  assert.ok(!joined(io).some((c) => c.startsWith('gh issue comment')), joined(io).join('\n'))
})

test('start: a parallel ticket in its place says nothing of the order', async () => {
  const { io, error } = await run(labelled('parallel'))
  assert.equal(error, null)
  assert.ok(createsBranch(io))
  assert.doesNotMatch(said(io), /out of order/)
})

test('start: a parallel ticket still waits for its own blockers and for the MVP', async () => {
  const own = await run({
    ...orderResponses({ blockedBy: { 15: [9] }, subIssues: { 12: [sub(13), sub(15)] } }),
    ...labelled('parallel'),
  })
  assert.match(own.error?.message ?? '', /- #15 is blocked by #9 \(open\)/)
  assert.doesNotMatch(own.error.message, /earlier sub-issues/)
  nothingDone(own.io)
  const post = await run({
    [`gh api repos/${R}/issues/15/parent`]: '20\n',
    ...orderResponses({
      openPrds: [prd(12), prd(20, 'Post-MVP')],
      subIssues: { 20: [sub(15)] },
    }),
    ...labelled('parallel'),
  })
  assert.match(post.error?.message ?? '', /- PRD #20 is Post-MVP while MVP PRDs are open: #12/)
})

test('start: the --out-of-order comment of a parallel ticket also names what parallel skipped', async () => {
  const { io, error } = await run(
    {
      ...orderResponses({ blockedBy: { 15: [9] }, subIssues: { 12: [sub(13), sub(15)] } }),
      ...labelled('parallel'),
    },
    { outOfOrder: 'the demo needs it' },
  )
  assert.equal(error, null)
  assert.ok(createsBranch(io))
  const body = io.inputs.find((text) => text.startsWith('## Out of order')) ?? ''
  assert.match(body, /- #15 is blocked by #9 \(open\)/)
  assert.match(body, /- earlier sub-issues of PRD #12 are open: #13/)
})

test('start: a parallel ticket does not skip the limit of one ticket building', async () => {
  const io = twoFoldersIo(
    { ...OUT_OF_CHAIN, ...labelled('parallel') },
    {
      ticket: { branch: 'feature/9-automation' },
      occupants: { 9: { state: 'OPEN', prd: 11 } },
    },
  )
  const error = await refusal(async () => start(io, { args: { numbers: [15] }, config: CONFIG2 }))
  assert.match(error?.message ?? '', /one ticket building per lane/)
})
