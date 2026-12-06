import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CONFIG, fakeIo, refusal, TODO, writeCalls } from '../work-test-support.mjs'

const R = CONFIG.github.repository
const API = `gh api repos/${R}`
const gh = (io) => io.calls.map((call) => call.join(' '))
const handle = async (name, { args, responses }) => {
  const io = fakeIo(responses)
  // Non-literal specifier keeps knip quiet until the module exists; T5 restores a plain import.
  const run = (await import(new URL('./relations.mjs', import.meta.url).href))[name]
  const full = { numbers: [], json: false, dryRun: false, ...args }
  const error = await refusal(() => run(io, { args: full, config: CONFIG }))
  return { io, error }
}

// block
const block = (args, blockedBy = '[12]') =>
  handle('block', {
    args: { numbers: [15], by: 9, ...args },
    responses: {
      [`${API}/issues/15/dependencies/blocked_by`]: blockedBy,
      [`${API}/issues/9 --jq .id`]: '555\n',
      'gh api -X POST': '{}',
    },
  })

test('block: reads the blockers, resolves the id of m and posts the dependency', TODO, async () => {
  const { io, error } = await block({ json: true })
  assert.equal(error, null)
  assert.deepEqual(gh(io), [
    `${API}/issues/15/dependencies/blocked_by --jq [.[].number]`,
    `${API}/issues/9 --jq .id`,
    `gh api -X POST repos/${R}/issues/15/dependencies/blocked_by -F issue_id=555`,
  ])
  assert.deepEqual(io.output, [JSON.stringify({ number: 15, blockedBy: 9, added: true })])
})

test('block: already linked writes nothing', TODO, async () => {
  const { io, error } = await block({ json: true }, '[9,12]')
  assert.equal(error, null)
  assert.equal(gh(io).length, 1)
  assert.deepEqual(writeCalls(io), [])
  assert.deepEqual(io.output, [JSON.stringify({ number: 15, blockedBy: 9, added: false })])
})

test('block: an issue cannot block itself', TODO, async () => {
  const { io, error } = await block({ by: 15 })
  assert.ok(error, 'expected a refusal')
  assert.deepEqual(io.calls, [])
})

test('block: --dry-run writes nothing', TODO, async () => {
  const { io, error } = await block({ dryRun: true })
  assert.equal(error, null)
  assert.deepEqual(writeCalls(io), [])
})

// sub-issue
const noParent = Object.assign(new Error('HTTP 404'), { stderr: 'HTTP 404' })
const sub = (args, parent = noParent) =>
  handle('subIssue', {
    args: { numbers: [4, 15], ...args },
    responses: {
      [`${API}/issues/15/parent --jq .number`]: parent,
      [`${API}/issues/15 --jq .id`]: '555\n',
      'gh api -X POST': '{}',
    },
  })

test('sub-issue: with no parent it resolves the id of n and posts to the PRD', TODO, async () => {
  const { io, error } = await sub({ json: true })
  assert.equal(error, null)
  assert.deepEqual(gh(io), [
    `${API}/issues/15/parent --jq .number`,
    `${API}/issues/15 --jq .id`,
    `gh api -X POST repos/${R}/issues/4/sub_issues -F sub_issue_id=555`,
  ])
  assert.deepEqual(io.output, [JSON.stringify({ prd: 4, number: 15, added: true })])
})

test('sub-issue: already under the same PRD writes nothing', TODO, async () => {
  const { io, error } = await sub({ json: true }, '4\n')
  assert.equal(error, null)
  assert.deepEqual(writeCalls(io), [])
  assert.deepEqual(io.output, [JSON.stringify({ prd: 4, number: 15, added: false })])
})

test('sub-issue: another parent is refused and named', TODO, async () => {
  const { io, error } = await sub({}, '7\n')
  assert.ok(error, 'expected a refusal')
  assert.match(error.message, /#7/)
  assert.deepEqual(writeCalls(io), [])
})

test('sub-issue: --dry-run writes nothing', TODO, async () => {
  const { io, error } = await sub({ dryRun: true })
  assert.equal(error, null)
  assert.deepEqual(writeCalls(io), [])
})
