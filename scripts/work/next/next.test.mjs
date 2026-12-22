// Ticket 392: `pnpm work next` prints the next ticket of the PRD chain (ADR-0094).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { joined } from '../_shared/work-test-support.mjs'
import { orderResponses, prd, sub } from '../start/start.test-support.mjs'
import { technicalPrd } from '../start/start.two-folders.test-support.mjs'
import { fakeIo, writeCalls } from '../test-support/fake-io.mjs'
import { CONFIG } from '../test-support/fixtures.mjs'
import { next } from './next.mjs'

const R = CONFIG.github.repository
const TITLE = 'Invite by email'
const card = (name) => ({
  data: {
    repository: {
      issue: {
        title: TITLE,
        projectItems: {
          nodes: [
            { project: { number: 2 }, fieldValueByName: { name: 'Done' } },
            { project: { number: 1 }, fieldValueByName: { name } },
          ],
        },
      },
    },
  },
})
const noCard = { data: { repository: { issue: { title: TITLE, projectItems: { nodes: [] } } } } }
const MVP = [prd(10), prd(11), prd(384), prd(30, 'Post-MVP')]
const CHAIN = { blockedBy: { 11: [10] } }
const OPEN = { 10: [sub(100, 'closed'), sub(101), sub(102)] }

const runNext = async (responses = {}, args = {}) => {
  const io = fakeIo(
    {
      ...orderResponses({ openPrds: MVP, subIssues: OPEN, ...CHAIN }),
      'gh api graphql': card('Ready'),
      'gh issue view': { number: 101, title: TITLE },
      [`gh api repos/${R}/issues/101 --jq .title`]: `${TITLE}\n`,
      ...responses,
    },
    { env: {} },
  )
  await next(io, { args: { numbers: [], json: false, dryRun: false, ...args }, config: CONFIG })
  return io
}
const printed = (io) => JSON.parse(io.output.at(-1))
// The product lane of an answer, as the flat object `next` printed before the lanes (ticket 450).
const product = (io) => {
  const { lane, ...found } = printed(io).lanes.find((l) => l.lane === 'product')
  return found
}

test('next prints the first open sub-issue of the first unblocked MVP PRD when it is Ready, reading only', async () => {
  const io = await runNext()
  assert.match(io.output.join('\n'), new RegExp(`Next: #101 ${TITLE} \\(PRD #10\\)`))
  assert.deepEqual(writeCalls(io), [])
  const graphql = io.calls.find((call) => call.includes('graphql'))
  const text = graphql.join(' ')
  for (const part of [
    'projectItems',
    'fieldValueByName',
    'Status',
    'owner=worKampo',
    'name=workampo',
    'number=101',
  ])
    assert.ok(text.includes(part), `${part}: ${text}`)
})

test('next --json prints { prd, number, title, column, ready }', async () => {
  const io = await runNext({}, { json: true })
  assert.deepEqual(product(io), {
    prd: 10,
    number: 101,
    title: TITLE,
    column: 'Ready',
    ready: true,
  })
})

test('next skips the unordered PRDs and uses Post-MVP only when no MVP PRD is open', async () => {
  const onlyPost = orderResponses({
    openPrds: [prd(384), prd(30, 'Post-MVP'), prd(31, 'Post-MVP')],
    subIssues: { 30: [sub(101)] },
    blockedBy: { 31: [30] },
  })
  const io = await runNext(onlyPost, { json: true })
  assert.equal(product(io).prd, 30)
  assert.deepEqual(io.warnings, [])
})

test('next warns when the PRD chain has several heads and uses the lowest number', async () => {
  const io = await runNext(orderResponses({ openPrds: MVP, subIssues: OPEN }), { json: true })
  assert.match(
    io.warnings.join('\n'),
    /the PRD chain has several heads: #10, #11; fix it with pnpm work block/,
  )
  assert.equal(product(io).prd, 10)
})

test('next with no ordered PRD open says so', async () => {
  const none = orderResponses({ openPrds: [prd(384), prd(390, 'Post-MVP')] })
  const text = await runNext(none)
  assert.match(text.output.join('\n'), /No ordered PRD is open\./)
  const json = await runNext(none, { json: true })
  assert.deepEqual(product(json), { prd: null, number: null })
})

test('next takes the first open sub-issue, and says when the head PRD has none', async () => {
  assert.equal(product(await runNext({}, { json: true })).number, 101)
  const closed = orderResponses({
    openPrds: MVP,
    ...CHAIN,
    subIssues: { 10: [sub(100, 'closed'), sub(101, 'closed')] },
  })
  const text = await runNext(closed)
  assert.match(
    text.output.join('\n'),
    /PRD #10 has no open sub-issue: close it \(docs\/process\/cycle\.md#prd-lifecycle\)/,
  )
  assert.deepEqual(product(await runNext(closed, { json: true })), { prd: 10, number: null })
})

test('next: Backlog or no card at all means it is not refined yet', async () => {
  for (const responses of [{ 'gh api graphql': card('Backlog') }, { 'gh api graphql': noCard }]) {
    const io = await runNext(responses)
    assert.match(
      io.output.join('\n'),
      /#101 is not refined yet \(Backlog\): refine it first \(PRD #10\)/,
    )
  }
  const json = product(await runNext({ 'gh api graphql': noCard }, { json: true }))
  assert.equal(json.ready, false)
})

test('next: another column means the next ticket waits for it', async () => {
  const io = await runNext({ 'gh api graphql': card('Build') }, { json: true })
  assert.deepEqual(product(io), {
    prd: 10,
    number: 101,
    title: TITLE,
    column: 'Build',
    ready: false,
  })
  const text = await runNext({ 'gh api graphql': card('Build') })
  assert.match(text.output.join('\n'), /#101 is in Build \(PRD #10\): the next ticket waits for it/)
})

test('next with the board unreadable warns and prints the ticket with the column unknown', async () => {
  const io = await runNext({ 'gh api graphql': new Error('HTTP 502') })
  assert.ok(io.warnings.length, 'expected a warning')
  assert.match(
    io.output.join('\n'),
    new RegExp(`Next: #101 ${TITLE} \\(PRD #10\\), column unknown`),
  )
  assert.ok(joined(io).some((call) => call.includes('graphql')))
})

test('next says when every open ordered PRD is blocked, naming the blockers', async () => {
  const blocked = orderResponses({
    openPrds: [prd(10), prd(11), prd(384)],
    blockedBy: { 10: [9], 11: [10, 8] },
  })
  const text = await runNext(blocked)
  const said = text.output.join('\n')
  assert.match(said, /every open ordered PRD is blocked: #10 by #9; #11 by #10, #8/)
  assert.doesNotMatch(said, /Product lane: No ordered PRD is open/)
  const json = await runNext(blocked, { json: true })
  assert.deepEqual(product(json), {
    prd: null,
    number: null,
    blocked: [
      { prd: 10, by: [9] },
      { prd: 11, by: [10, 8] },
    ],
  })
})

// Ticket 450 decision 8: one result per lane, technical first, each on the chain of its own lane.
// PRD #10 and #11 are technical (#11 after #10), #20 and #21 product (#21 after #20); #20 is also blocked
// by the technical #11, which the product lane ignores. #384 is technical and has no order.
const LANE_PRDS = [technicalPrd(10), technicalPrd(11), prd(20), prd(21), technicalPrd(384)]
const LANE_CHAIN = { blockedBy: { 11: [10], 21: [20], 20: [11] } }
const LANE_SUBS = { 10: [sub(101)], 20: [sub(201)], 21: [sub(211)] }
const runLanes = (overrides = {}, args = {}) =>
  runNext(
    {
      ...orderResponses({
        openPrds: LANE_PRDS,
        subIssues: LANE_SUBS,
        ...LANE_CHAIN,
      }),
      [`gh api repos/${R}/issues/201 --jq .title`]: `${TITLE}\n`,
      ...overrides,
    },
    args,
  )
const ticket = (lane, { prd: prdNumber, number }) => ({
  lane,
  prd: prdNumber,
  number,
  title: TITLE,
  column: 'Ready',
  ready: true,
})

test("next --json prints { lanes: [...] }, technical first, each with today's fields", async () => {
  const io = await runLanes({}, { json: true })
  assert.deepEqual(printed(io), {
    lanes: [
      ticket('technical', { prd: 10, number: 101 }),
      ticket('product', { prd: 20, number: 201 }),
    ],
  })
})

test('next prints one line per lane, technical first', async () => {
  const io = await runLanes()
  const lines = io.output.join('\n').split('\n')
  const technical = lines.findIndex((line) => /#101\b.*\(PRD #10\)/.test(line))
  const product = lines.findIndex((line) => /#201\b.*\(PRD #20\)/.test(line))
  assert.ok(technical >= 0 && product > technical, lines.join('\n'))
  assert.match(lines[technical], /technical|técnico/i)
  assert.match(lines[product], /product/i)
})

test('next: a blocker from the other lane does not block a PRD, one of its own lane does', async () => {
  const { lanes } = printed(await runLanes({}, { json: true }))
  // #20 is blocked by the technical #11 and still heads the product lane; #21 waits for #20.
  assert.equal(lanes.find((l) => l.lane === 'product').prd, 20)
  assert.equal(lanes.find((l) => l.lane === 'technical').prd, 10)
})

test('next: no several-heads warning from PRDs that head the other lane', async () => {
  const io = await runLanes({}, { json: true })
  assert.equal(printed(io).lanes?.length, 2)
  assert.deepEqual(io.warnings, [])
})

test('next: a lane with no ordered PRD open says so while the other still answers', async () => {
  const onlyProduct = orderResponses({
    openPrds: [prd(20), technicalPrd(384)],
    subIssues: LANE_SUBS,
  })
  const json = printed(await runLanes(onlyProduct, { json: true }))
  assert.deepEqual(json, {
    lanes: [
      { lane: 'technical', prd: null, number: null },
      ticket('product', { prd: 20, number: 201 }),
    ],
  })
  const text = await runLanes(onlyProduct)
  assert.match(text.output.join('\n'), /No ordered PRD is open/)
  assert.match(text.output.join('\n'), /#201/)
})

test('next: a lane whose open PRDs are all blocked names the blockers, per lane', async () => {
  const blocked = orderResponses({
    openPrds: LANE_PRDS,
    subIssues: LANE_SUBS,
    blockedBy: { 11: [10], 21: [20], 20: [9] },
  })
  const { lanes } = printed(await runLanes(blocked, { json: true }))
  assert.deepEqual(
    lanes.find((l) => l.lane === 'product'),
    {
      lane: 'product',
      prd: null,
      number: null,
      blocked: [{ prd: 20, by: [9] }],
    },
  )
  assert.equal(lanes.find((l) => l.lane === 'technical').prd, 10)
})

test('next: the milestone rule is global, a lane with only Post-MVP PRDs waits while an MVP PRD is open', async () => {
  const mixed = orderResponses({
    openPrds: [technicalPrd(10, 'Post-MVP'), prd(30)],
    subIssues: { 10: [sub(101)], 30: [sub(201)] },
  })
  const { lanes } = printed(await runLanes(mixed, { json: true }))
  assert.deepEqual(
    lanes.find((l) => l.lane === 'technical'),
    { lane: 'technical', prd: null, number: null },
  )
  assert.equal(lanes.find((l) => l.lane === 'product').prd, 30)
})

test('next: with no MVP PRD open in either lane, each lane uses its Post-MVP PRDs', async () => {
  const post = orderResponses({
    openPrds: [technicalPrd(10, 'Post-MVP'), prd(30, 'Post-MVP')],
    subIssues: { 10: [sub(101)], 30: [sub(201)] },
  })
  const { lanes } = printed(await runLanes(post, { json: true }))
  assert.equal(lanes.find((l) => l.lane === 'technical').prd, 10)
  assert.equal(lanes.find((l) => l.lane === 'product').prd, 30)
})

test('next reads no blockers of a PRD outside the milestone in use, so its failure never stops it', async () => {
  const io = await runNext({
    [`gh api repos/${R}/issues/30/dependencies/blocked_by`]: new Error('HTTP 502'),
  })
  assert.equal(io.output.at(-1), `Product lane: Next: #101 ${TITLE} (PRD #10)`)
  assert.ok(!joined(io).some((c) => c.includes('issues/30/dependencies/blocked_by')))
})

test('next reads only, as before', async () => {
  const io = await runLanes({}, { json: true })
  assert.equal(printed(io).lanes?.length, 2)
  assert.deepEqual(writeCalls(io), [])
  assert.ok(joined(io).length > 0)
})
