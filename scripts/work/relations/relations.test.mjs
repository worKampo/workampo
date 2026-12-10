import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fakeIo, writeCalls } from '../test-support/fake-io.mjs'
import { CONFIG } from '../test-support/fixtures.mjs'
import { refusal } from '../work-test-support.mjs'
import { block as blockVerb, subIssue } from './relations.mjs'

const R = CONFIG.github.repository
const API = `gh api repos/${R}`
const gh = (io) => io.calls.map((call) => call.join(' '))
const handle = async (run, { args, responses }) => {
  const io = fakeIo(responses)
  const full = { numbers: [], json: false, dryRun: false, ...args }
  const error = await refusal(() => run(io, { args: full, config: CONFIG }))
  return { io, error }
}

// block
const BLOCKED_BY = `gh api --paginate repos/${R}/issues/15/dependencies/blocked_by`
const block = (args, blockedBy = '12\n') =>
  handle(blockVerb, {
    args: { numbers: [15], by: 9, ...args },
    responses: {
      [BLOCKED_BY]: blockedBy,
      [`${API}/issues/9 --jq .id`]: '555\n',
      'gh api -X POST': '{}',
      'gh api -X DELETE': '',
    },
  })

test('block: reads the blockers, resolves the id of m and posts the dependency', async () => {
  const { io, error } = await block({ json: true })
  assert.equal(error, null)
  assert.deepEqual(gh(io), [
    `${BLOCKED_BY} --jq .[].number`,
    `${API}/issues/9 --jq .id`,
    `gh api -X POST repos/${R}/issues/15/dependencies/blocked_by -F issue_id=555`,
  ])
  assert.deepEqual(io.output, [JSON.stringify({ number: 15, blockedBy: 9, added: true })])
})

test('block: already linked writes nothing, on any page of the blockers', async () => {
  // --paginate --jq prints one number per line across the pages.
  const { io, error } = await block({ json: true }, '3\n7\n12\n9\n')
  assert.equal(error, null)
  assert.equal(gh(io).length, 1)
  assert.deepEqual(writeCalls(io), [])
  assert.deepEqual(io.output, [JSON.stringify({ number: 15, blockedBy: 9, added: false })])
})

test('block: an issue cannot block itself', async () => {
  const { io, error } = await block({ by: 15 })
  assert.ok(error, 'expected a refusal')
  assert.deepEqual(io.calls, [])
})

test('block: --dry-run writes nothing', async () => {
  const { io, error } = await block({ dryRun: true })
  assert.equal(error, null)
  assert.deepEqual(writeCalls(io), [])
})

test('block: --dry-run --json prints only the object it would return', async () => {
  const { io, error } = await block({ dryRun: true, json: true })
  assert.equal(error, null)
  assert.deepEqual(io.output, [
    JSON.stringify({ number: 15, blockedBy: 9, added: true, dryRun: true }),
  ])
})

// sub-issue
const noParent = Object.assign(new Error('HTTP 404'), { stderr: 'HTTP 404' })
const sub = (args, parent = noParent) =>
  handle(subIssue, {
    args: { numbers: [4, 15], ...args },
    responses: {
      [`${API}/issues/15/parent --jq .number`]: parent,
      [`${API}/issues/15 --jq .id`]: '555\n',
      'gh api -X POST': '{}',
    },
  })

test('sub-issue: with no parent it resolves the id of n and posts to the PRD', async () => {
  const { io, error } = await sub({ json: true })
  assert.equal(error, null)
  assert.deepEqual(gh(io), [
    `${API}/issues/15/parent --jq .number`,
    `${API}/issues/15 --jq .id`,
    `gh api -X POST repos/${R}/issues/4/sub_issues -F sub_issue_id=555`,
  ])
  assert.deepEqual(io.output, [JSON.stringify({ prd: 4, number: 15, added: true })])
})

test('sub-issue: already under the same PRD writes nothing', async () => {
  const { io, error } = await sub({ json: true }, '4\n')
  assert.equal(error, null)
  assert.deepEqual(writeCalls(io), [])
  assert.deepEqual(io.output, [JSON.stringify({ prd: 4, number: 15, added: false })])
})

test('sub-issue: another parent is refused and named', async () => {
  const { io, error } = await sub({}, '7\n')
  assert.ok(error, 'expected a refusal')
  assert.match(error.message, /#7/)
  assert.deepEqual(writeCalls(io), [])
})

test('sub-issue: --dry-run writes nothing', async () => {
  const { io, error } = await sub({ dryRun: true })
  assert.equal(error, null)
  assert.deepEqual(writeCalls(io), [])
})

// block --remove
const DELETE = `gh api -X DELETE repos/${R}/issues/15/dependencies/blocked_by/555`

test('block --remove: resolves the id of m and deletes the dependency', async () => {
  // T1 of #392: flips in T2 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const { io, error } = await block({ remove: true, json: true }, '12\n9\n')
    assert.equal(error, null)
    assert.deepEqual(gh(io), [`${BLOCKED_BY} --jq .[].number`, `${API}/issues/9 --jq .id`, DELETE])
    assert.deepEqual(io.output, [JSON.stringify({ number: 15, blockedBy: 9, removed: true })])
    const line = await block({ remove: true }, '9\n')
    assert.deepEqual(line.io.output, ['#15 is no longer blocked by #9'])
  })
})

test('block --remove: not blocked by m writes nothing', async () => {
  // T1 of #392: flips in T2 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const { io, error } = await block({ remove: true, json: true }, '12\n')
    assert.equal(error, null)
    assert.deepEqual(gh(io), [`${BLOCKED_BY} --jq .[].number`])
    assert.deepEqual(writeCalls(io), [])
    assert.deepEqual(io.output, [JSON.stringify({ number: 15, blockedBy: 9, removed: false })])
    const line = await block({ remove: true }, '12\n')
    assert.deepEqual(line.io.output, ['#15 was not blocked by #9'])
  })
})

test('block --remove --dry-run writes nothing and prints the delete', async () => {
  // T1 of #392: flips in T2 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const { io, error } = await block({ remove: true, dryRun: true }, '9\n')
    assert.equal(error, null)
    assert.deepEqual(writeCalls(io), [])
    assert.match(io.output.join('\n'), new RegExp(`Would run: ${DELETE}`))
  })
})
