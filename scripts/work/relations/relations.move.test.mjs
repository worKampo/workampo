// Ticket 441: `sub-issue <prd> <n> --move` changes the PRD of a ticket (replace_parent) (ADR-0094).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { refusal } from '../_shared/work-test-support.mjs'
import { fakeIo, writeCalls } from '../test-support/fake-io.mjs'
import { CONFIG } from '../test-support/fixtures.mjs'
import { subIssue } from './relations.mjs'

const R = CONFIG.github.repository
const API = `gh api repos/${R}`
const noParent = Object.assign(new Error('HTTP 404'), { stderr: 'HTTP 404' })
const item = (number) => JSON.stringify({ number, id: 100 + number, state: 'open' })
const listed = (...numbers) => `${numbers.map(item).join('\n')}\n`
const POST = `gh api -X POST repos/${R}/issues/4/sub_issues -F sub_issue_id=115`
const PATCH = `gh api -X PATCH repos/${R}/issues/4/sub_issues/priority -F sub_issue_id=115`

const move = async ({
  args,
  parent = '6\n',
  ticketLabels = 'type:chore size:S\n',
  prdLabels = 'type:prd\n',
  children = listed(7, 9),
}) => {
  const io = fakeIo({
    [`${API}/issues/15/parent --jq .number`]: parent,
    [`${API}/issues/15 --jq [.labels`]: ticketLabels,
    [`${API}/issues/4 --jq [.labels`]: prdLabels,
    [`${API}/issues/15 --jq .id`]: '115\n',
    'gh api --paginate': children,
    'gh api -X': '{}',
  })
  const full = { numbers: [4, 15], json: false, dryRun: false, move: true, ...args }
  const error = await refusal(() => subIssue(io, { args: full, config: CONFIG }))
  return { io, error }
}
const refuses = ({ io, error }, pattern) => {
  assert.ok(error, 'expected a refusal')
  assert.match(error.message, pattern)
  assert.deepEqual(writeCalls(io), [])
}

test('sub-issue --move replaces the parent with replace_parent and says where it came from', async () => {
  const { io, error } = await move({ args: {} })
  assert.equal(error, null)
  assert.deepEqual(writeCalls(io), [`${POST} -F replace_parent=true`])
  assert.deepEqual(io.output, ['#15 moved from #6 to #4'])
})

test('sub-issue --move with --after places it in the new PRD after the replace', async () => {
  const { io, error } = await move({ args: { after: 7, json: true } })
  assert.equal(error, null)
  assert.deepEqual(writeCalls(io), [`${POST} -F replace_parent=true`, `${PATCH} -F after_id=107`])
  assert.deepEqual(io.output, [
    JSON.stringify({ prd: 4, number: 15, added: true, moved: true, after: 7, from: 6 }),
  ])
  const first = await move({ args: { first: true } })
  assert.deepEqual(writeCalls(first.io), [
    `${POST} -F replace_parent=true`,
    `${PATCH} -F before_id=107`,
  ])
  assert.deepEqual(first.io.output, ['#15 moved from #6 to #4, first'])
})

test('sub-issue --move on a ticket with no parent just adds it, without replace_parent', async () => {
  const { io, error } = await move({ args: { json: true }, parent: noParent })
  assert.equal(error, null)
  assert.deepEqual(writeCalls(io), [POST])
  assert.deepEqual(io.output, [JSON.stringify({ prd: 4, number: 15, added: true, from: null })])
})

test('sub-issue --move on a ticket already under that PRD writes nothing, or only repositions it', async () => {
  const same = await move({ args: {}, parent: '4\n' })
  assert.equal(same.error, null)
  assert.deepEqual(writeCalls(same.io), [])
  assert.deepEqual(same.io.output, ['#15 was already under #4'])
  const placed = await move({ args: { after: 7 }, parent: '4\n', children: listed(9, 15, 7) })
  assert.deepEqual(writeCalls(placed.io), [`${PATCH} -F after_id=107`])
  assert.deepEqual(placed.io.output, ['#15 moved after #7 in #4'])
})

test('sub-issue --move refuses a PRD, and a target that is not a PRD, before any write', async () => {
  refuses(await move({ args: {}, ticketLabels: 'type:prd\n' }), /#15 is a PRD/)
  refuses(await move({ args: {}, prdLabels: 'type:chore\n' }), /#4 is not a PRD/)
  refuses(await move({ args: { after: 7 }, ticketLabels: 'type:prd\n' }), /#15 is a PRD/)
})

test('sub-issue --move with a position still refuses a non-sibling anchor before any write', async () => {
  refuses(await move({ args: { after: 8 } }), /#8 is not a sub-issue of #4/)
})

test('sub-issue --move --dry-run reads, writes nothing and prints the replace', async () => {
  const { io, error } = await move({ args: { dryRun: true } })
  assert.equal(error, null)
  assert.deepEqual(writeCalls(io), [])
  assert.match(io.output.join('\n'), new RegExp(`Would run: ${POST} -F replace_parent=true`))
})

test('sub-issue without --move still refuses another parent and suggests --move', async () => {
  for (const extra of [{}, { after: 7 }]) {
    refuses(
      await move({ args: { move: false, ...extra } }),
      /#15 already belongs to #6: to change its PRD, add --move/,
    )
  }
})
