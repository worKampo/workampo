// Ticket 392: `sub-issue <prd> <n> --after <m> | --first` places the ticket in its position (ADR-0091).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fakeIo, writeCalls } from '../test-support/fake-io.mjs'
import { CONFIG } from '../test-support/fixtures.mjs'
import { refusal } from '../work-test-support.mjs'
import { subIssue } from './relations.mjs'

const R = CONFIG.github.repository
const API = `gh api repos/${R}`
const LIST = `gh api --paginate repos/${R}/issues/4/sub_issues --jq .[] | {number, id, state}`
const PATCH = `gh api -X PATCH repos/${R}/issues/4/sub_issues/priority`
const noParent = Object.assign(new Error('HTTP 404'), { stderr: 'HTTP 404' })
const calls = (io) => io.calls.map((call) => call.join(' '))
const item = (number, state = 'open') => JSON.stringify({ number, id: 100 + number, state })
// The sub-issues of PRD #4 in order, one JSON object per line as the jq filter prints them.
const listed = (...numbers) => `${numbers.map((n) => item(n)).join('\n')}\n`

const place = async ({ args, children, parent = noParent, extra = {} }) => {
  const io = fakeIo({
    [`${API}/issues/15/parent --jq .number`]: parent,
    'gh api --paginate': children,
    [`${API}/issues/15 --jq .id`]: '115\n',
    [`${API}/issues/7 --jq .id`]: '107\n',
    [`${API}/issues/9 --jq .id`]: '109\n',
    'gh api -X': '{}',
    ...extra,
  })
  const full = { numbers: [4, 15], json: false, dryRun: false, ...args }
  const error = await refusal(() => subIssue(io, { args: full, config: CONFIG }))
  return { io, error }
}
const refuses = ({ io, error }, pattern) => {
  assert.ok(error, 'expected a refusal')
  assert.match(error.message, pattern)
  assert.deepEqual(writeCalls(io), [])
}

test('sub-issue --after: adds the issue, then moves it after m, in that order of calls', async () => {
  // T1 of #392: flips in T2 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const { io, error } = await place({ args: { after: 7, json: true }, children: listed(7, 9) })
    assert.equal(error, null)
    const all = calls(io)
    const at = (call) => all.indexOf(call)
    const post = `gh api -X POST repos/${R}/issues/4/sub_issues -F sub_issue_id=115`
    const patch = `${PATCH} -F sub_issue_id=115 -F after_id=107`
    assert.ok(at(`${API}/issues/15/parent --jq .number`) >= 0, all.join('\n'))
    assert.ok(at(`${API}/issues/15/parent --jq .number`) < at(LIST), all.join('\n'))
    assert.ok(at(LIST) < at(post) && at(post) < at(patch), all.join('\n'))
    assert.deepEqual(writeCalls(io), [post, patch])
    assert.deepEqual(io.output, [
      JSON.stringify({ prd: 4, number: 15, added: true, moved: true, after: 7 }),
    ])
  })
})

test('sub-issue --after: an issue already under the PRD is only moved', async () => {
  // T1 of #392: flips in T2 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const { io, error } = await place({
      args: { after: 7, json: true },
      children: listed(9, 15, 7),
      parent: '4\n',
    })
    assert.equal(error, null)
    assert.deepEqual(writeCalls(io), [`${PATCH} -F sub_issue_id=115 -F after_id=107`])
    assert.deepEqual(io.output, [
      JSON.stringify({ prd: 4, number: 15, added: false, moved: true, after: 7 }),
    ])
  })
})

test('sub-issue --after: already right after m writes nothing', async () => {
  // T1 of #392: flips in T2 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const { io, error } = await place({
      args: { after: 7, json: true },
      children: listed(9, 7, 15),
      parent: '4\n',
    })
    assert.equal(error, null)
    assert.deepEqual(writeCalls(io), [])
    assert.deepEqual(io.output, [
      JSON.stringify({ prd: 4, number: 15, added: false, moved: false, after: 7 }),
    ])
  })
})

test('sub-issue --first: moves before the current first sub-issue', async () => {
  // T1 of #392: flips in T2 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const moved = await place({
      args: { first: true, json: true },
      children: listed(7, 15),
      parent: '4\n',
    })
    assert.equal(moved.error, null)
    assert.deepEqual(writeCalls(moved.io), [`${PATCH} -F sub_issue_id=115 -F before_id=107`])
    assert.deepEqual(moved.io.output, [
      JSON.stringify({ prd: 4, number: 15, added: false, moved: true, first: true }),
    ])
    const added = await place({ args: { first: true, json: true }, children: listed(7, 9) })
    assert.equal(added.error, null)
    assert.deepEqual(writeCalls(added.io), [
      `gh api -X POST repos/${R}/issues/4/sub_issues -F sub_issue_id=115`,
      `${PATCH} -F sub_issue_id=115 -F before_id=107`,
    ])
    assert.deepEqual(added.io.output, [
      JSON.stringify({ prd: 4, number: 15, added: true, moved: true, first: true }),
    ])
  })
})

test('sub-issue --first: already first writes nothing', async () => {
  // T1 of #392: flips in T2 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const { io, error } = await place({
      args: { first: true, json: true },
      children: listed(15, 7),
      parent: '4\n',
    })
    assert.equal(error, null)
    assert.deepEqual(writeCalls(io), [])
    assert.deepEqual(io.output, [
      JSON.stringify({ prd: 4, number: 15, added: false, moved: false, first: true }),
    ])
  })
})

test('sub-issue with a position prints its lines', async () => {
  // T1 of #392: flips in T2 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const say = async (options) => (await place(options)).io.output
    const under = '4\n'
    assert.deepEqual(await say({ args: { after: 7 }, children: listed(7, 9) }), [
      '#15 is now a sub-issue of #4, after #7',
    ])
    assert.deepEqual(await say({ args: { first: true }, children: listed(7, 9) }), [
      '#15 is now a sub-issue of #4, first',
    ])
    assert.deepEqual(await say({ args: { after: 7 }, children: listed(9, 15, 7), parent: under }), [
      '#15 moved after #7 in #4',
    ])
    assert.deepEqual(await say({ args: { first: true }, children: listed(7, 15), parent: under }), [
      '#15 moved first in #4',
    ])
    assert.deepEqual(await say({ args: { after: 7 }, children: listed(7, 15, 9), parent: under }), [
      '#15 was already after #7 in #4',
    ])
    assert.deepEqual(await say({ args: { first: true }, children: listed(15, 7), parent: under }), [
      '#15 was already first in #4',
    ])
  })
})

test('sub-issue with a position refuses before any write: itself, a non-sibling, another parent', async () => {
  // T1 of #392: flips in T2 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    refuses(await place({ args: { after: 15 }, children: listed(7) }), /#15 cannot go after itself/)
    refuses(await place({ args: { after: 8 }, children: listed(7) }), /#8 is not a sub-issue of #4/)
    refuses(await place({ args: { after: 7 }, children: listed(7), parent: '6\n' }), /#6/)
  })
})

test('sub-issue --after --dry-run writes nothing and prints the add and the move', async () => {
  // T1 of #392: flips in T2 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const { io, error } = await place({ args: { after: 7, dryRun: true }, children: listed(7, 9) })
    assert.equal(error, null)
    assert.deepEqual(writeCalls(io), [])
    const text = io.output.join('\n')
    assert.match(
      text,
      new RegExp(`Would run: gh api -X POST repos/${R}/issues/4/sub_issues -F sub_issue_id=115`),
    )
    assert.match(text, new RegExp(`Would run: ${PATCH} -F sub_issue_id=115 -F after_id=107`))
    const json = await place({
      args: { after: 7, dryRun: true, json: true },
      children: listed(7, 9),
    })
    assert.deepEqual(json.io.output, [
      JSON.stringify({ prd: 4, number: 15, added: true, moved: true, after: 7, dryRun: true }),
    ])
  })
})

test('sub-issue --first on an empty PRD only adds the issue', async () => {
  // T1 of #392: flips in T2 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const { io, error } = await place({ args: { first: true, json: true }, children: '' })
    assert.equal(error, null)
    assert.deepEqual(writeCalls(io), [
      `gh api -X POST repos/${R}/issues/4/sub_issues -F sub_issue_id=115`,
    ])
    assert.deepEqual(io.output, [
      JSON.stringify({ prd: 4, number: 15, added: true, moved: false, first: true }),
    ])
  })
})
