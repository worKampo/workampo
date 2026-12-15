import assert from 'node:assert/strict'
import { test } from 'node:test'
import { review } from '../review.mjs'
import { CONFIG, fakeIo, HEAD, prResponses, REPO } from '../review.test-support.mjs'

// `--reviewer-clean`: the App records the subagent reviewer's clean pass on the PR's head.
const APP = { login: 'workampo-agents[bot]', type: 'Bot' }
const PASS = `Reviewer pass: clean at ${HEAD}`
const POST = `gh api --method POST ${REPO}/issues/7/comments`

function ioWith(issueComments, head = HEAD) {
  const responses = prResponses({ issueComments })
  responses[`gh api ${REPO}/pulls/7 --jq .head.sha`] = `${head}\n`
  responses[POST] = '{}'
  return fakeIo(responses)
}
const posts = (io) => io.calls.filter((c) => c.join(' ').startsWith(POST))
const run = (io) => review(io, { args: { numbers: [7], reviewerClean: true }, config: CONFIG })

test('--reviewer-clean posts exactly "Reviewer pass: clean at <head sha>" as the App', async () => {
  const io = ioWith([])
  await run(io)
  assert.equal(posts(io).length, 1)
  assert.ok(posts(io)[0].includes(`body=${PASS}`))
})

test('--reviewer-clean does not post a duplicate at the same head by the App', async () => {
  const io = ioWith([{ id: 1, user: APP, body: PASS }])
  await run(io)
  assert.equal(posts(io).length, 0)
  assert.match(io.output.join('\n'), /already/i)
})

test('--reviewer-clean ignores a pass by someone else and posts again after a new head', async () => {
  const other = { id: 2, user: { login: 'someone', type: 'User' }, body: PASS }
  const io = ioWith([other])
  await run(io)
  assert.equal(posts(io).length, 1)

  const newHead = 'a'.repeat(40)
  const again = ioWith([{ id: 1, user: APP, body: PASS }], newHead)
  await run(again)
  assert.ok(posts(again)[0].includes(`body=Reviewer pass: clean at ${newHead}`))
})

test('--reviewer-clean needs the App token', async () => {
  const io = ioWith([])
  io.env = {}
  await assert.rejects(run(io), /GH_TOKEN/)
  assert.equal(posts(io).length, 0)
})
