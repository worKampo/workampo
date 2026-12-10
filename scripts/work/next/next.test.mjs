// Ticket 392: `pnpm work next` prints the next ticket of the PRD chain (ADR-0091).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { orderResponses, prd, sub } from '../start/start.test-support.mjs'
import { fakeIo, writeCalls } from '../test-support/fake-io.mjs'
import { CONFIG } from '../test-support/fixtures.mjs'
import { joined } from '../work-test-support.mjs'

const NEXT_MODULE = './next.mjs'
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

const next = async (responses = {}, args = {}) => {
  // A variable, so the unused-code check does not resolve a module T4 has not written yet.
  const { next: verb } = await import(NEXT_MODULE)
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
  await verb(io, { args: { numbers: [], json: false, dryRun: false, ...args }, config: CONFIG })
  return io
}
const printed = (io) => JSON.parse(io.output.at(-1))

test('next prints the first open sub-issue of the first unblocked MVP PRD when it is Ready, reading only', async () => {
  // T1 of #392: flips in T4 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const io = await next()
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
})

test('next --json prints { prd, number, title, column, ready }', async () => {
  // T1 of #392: flips in T4 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const io = await next({}, { json: true })
    assert.deepEqual(printed(io), {
      prd: 10,
      number: 101,
      title: TITLE,
      column: 'Ready',
      ready: true,
    })
  })
})

test('next skips the unordered PRDs and uses Post-MVP only when no MVP PRD is open', async () => {
  // T1 of #392: flips in T4 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const onlyPost = orderResponses({
      openPrds: [prd(384), prd(30, 'Post-MVP'), prd(31, 'Post-MVP')],
      subIssues: { 30: [sub(101)] },
      blockedBy: { 31: [30] },
    })
    const io = await next(onlyPost, { json: true })
    assert.equal(printed(io).prd, 30)
    assert.deepEqual(io.warnings, [])
  })
})

test('next warns when the PRD chain has several heads and uses the lowest number', async () => {
  // T1 of #392: flips in T4 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const io = await next(orderResponses({ openPrds: MVP, subIssues: OPEN }), { json: true })
    assert.match(
      io.warnings.join('\n'),
      /the PRD chain has several heads: #10, #11; fix it with pnpm work block/,
    )
    assert.equal(printed(io).prd, 10)
  })
})

test('next with no ordered PRD open says so', async () => {
  // T1 of #392: flips in T4 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const none = orderResponses({ openPrds: [prd(384), prd(390, 'Post-MVP')] })
    const text = await next(none)
    assert.match(text.output.join('\n'), /No ordered PRD is open\./)
    const json = await next(none, { json: true })
    assert.deepEqual(printed(json), { prd: null, number: null })
  })
})

test('next takes the first open sub-issue, and says when the head PRD has none', async () => {
  // T1 of #392: flips in T4 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    assert.equal(printed(await next({}, { json: true })).number, 101)
    const closed = orderResponses({
      openPrds: MVP,
      ...CHAIN,
      subIssues: { 10: [sub(100, 'closed'), sub(101, 'closed')] },
    })
    const text = await next(closed)
    assert.match(
      text.output.join('\n'),
      /PRD #10 has no open sub-issue: close it \(docs\/process\/cycle\.md#prd-lifecycle\)/,
    )
    assert.deepEqual(printed(await next(closed, { json: true })), { prd: 10, number: null })
  })
})

test('next: Backlog or no card at all means it is not refined yet', async () => {
  // T1 of #392: flips in T4 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    for (const responses of [{ 'gh api graphql': card('Backlog') }, { 'gh api graphql': noCard }]) {
      const io = await next(responses)
      assert.match(
        io.output.join('\n'),
        /#101 is not refined yet \(Backlog\): refine it first \(PRD #10\)/,
      )
    }
    const json = printed(await next({ 'gh api graphql': noCard }, { json: true }))
    assert.equal(json.ready, false)
  })
})

test('next: another column means the next ticket waits for it', async () => {
  // T1 of #392: flips in T4 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const io = await next({ 'gh api graphql': card('Build') }, { json: true })
    assert.deepEqual(printed(io), {
      prd: 10,
      number: 101,
      title: TITLE,
      column: 'Build',
      ready: false,
    })
    const text = await next({ 'gh api graphql': card('Build') })
    assert.match(
      text.output.join('\n'),
      /#101 is in Build \(PRD #10\): the next ticket waits for it/,
    )
  })
})

test('next with the board unreadable warns and prints the ticket with the column unknown', async () => {
  // T1 of #392: flips in T4 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const io = await next({ 'gh api graphql': new Error('HTTP 502') })
    assert.ok(io.warnings.length, 'expected a warning')
    assert.match(
      io.output.join('\n'),
      new RegExp(`Next: #101 ${TITLE} \\(PRD #10\\), column unknown`),
    )
    assert.ok(joined(io).some((call) => call.includes('graphql')))
  })
})
