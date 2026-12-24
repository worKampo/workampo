// Note 631: `next` skips the tickets of the product session (`owner:product`), and a PRD with nothing
// else open does not hold the next one.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { orderResponses, prd, productSub, sub } from '../start/start.test-support.mjs'
import { fakeIo } from '../test-support/fake-io.mjs'
import { CONFIG } from '../test-support/fixtures.mjs'
import { next } from './next.mjs'

const CARD = {
  data: {
    repository: {
      issue: {
        title: 'Invite by email',
        projectItems: {
          nodes: [{ project: { number: 1 }, fieldValueByName: { name: 'Ready' } }],
        },
      },
    },
  },
}
// The product lane of `next --json`, with the warnings: { answer, warnings, text }.
const run = async (order) => {
  const responses = { ...orderResponses(order), 'gh api graphql': CARD }
  const json = fakeIo(responses, { env: {} })
  await next(json, { args: { json: true }, config: CONFIG })
  const text = fakeIo(responses, { env: {} })
  await next(text, { args: { json: false }, config: CONFIG })
  const { lane, ...answer } = JSON.parse(json.output.at(-1)).lanes.find((l) => l.lane === 'product')
  return { answer, warnings: json.warnings, text: text.output.at(-1) }
}

test('next skips an owner:product ticket and gives the one after it', async () => {
  const { answer } = await run({
    openPrds: [prd(10)],
    subIssues: { 10: [productSub(101), sub(102), sub(103)] },
  })
  assert.equal(answer.prd, 10)
  assert.equal(answer.number, 102)
})

test('next: a PRD with only owner:product tickets open does not hold the PRD after it', async () => {
  const { answer, warnings } = await run({
    openPrds: [prd(10), prd(11), prd(12)],
    blockedBy: { 11: [10], 12: [11] },
    subIssues: { 10: [sub(100, 'closed'), productSub(101)], 11: [productSub(111)], 12: [sub(121)] },
  })
  assert.equal(answer.prd, 12)
  assert.equal(answer.number, 121)
  assert.deepEqual(warnings, [])
})

test('next: a PRD waiting for product does not free the one after it while its own blocker is open', async () => {
  const { answer } = await run({
    openPrds: [prd(10), prd(11), prd(12)],
    blockedBy: { 11: [10], 12: [11] },
    subIssues: { 10: [sub(101)], 11: [productSub(111)], 12: [sub(121)] },
  })
  assert.equal(answer.prd, 10)
  assert.equal(answer.number, 101)
})

test('next: a PRD waiting for product is no second head of the chain', async () => {
  const { answer, warnings } = await run({
    openPrds: [prd(10), prd(11)],
    subIssues: { 10: [productSub(101)], 11: [sub(111)] },
  })
  assert.equal(answer.number, 111)
  assert.deepEqual(warnings, [])
})

test('next: a chain with only owner:product tickets left says whose they are', async () => {
  const { answer, text } = await run({
    openPrds: [prd(10)],
    subIssues: { 10: [productSub(101)] },
  })
  assert.deepEqual(answer, { prd: null, number: null })
  assert.match(text, /only owner:product tickets are open \(PRD #10\)/)
})

test('next: a PRD with no open ticket at all still asks to close it', async () => {
  const { text } = await run({
    openPrds: [prd(10), prd(11)],
    blockedBy: { 11: [10] },
    subIssues: { 10: [productSub(101, 'closed')], 11: [sub(111)] },
  })
  assert.match(text, /PRD #10 has no open sub-issue: close it/)
})
