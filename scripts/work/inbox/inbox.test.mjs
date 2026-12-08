import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fakeIo } from '../test-support/fake-io.mjs'
import {
  BOARD,
  COMMENTS,
  CONFIG,
  commentsOf,
  data,
  ISSUES,
  PRS,
} from '../test-support/fixtures.mjs'
import { buildInbox, inbox } from './inbox.mjs'

test('inbox --json: compact items of kind, text and url', () => {
  const io = fakeIo({
    'gh issue list': ISSUES,
    'gh pr list': PRS,
    'gh project item-list': { items: BOARD },
    'git for-each-ref': '',
    [COMMENTS]: commentsOf(ISSUES),
    'gh api repos/worKampo/workampo/actions/runs': { workflow_runs: [] },
  })
  inbox(io, { args: { numbers: [], json: true, dryRun: false }, config: CONFIG })
  assert.equal(io.output.length, 1)
  assert.ok(!io.output[0].includes('\n'), 'one line, no indentation')
  const items = JSON.parse(io.output[0])
  assert.ok(items.length > 0)
  for (const item of items) assert.deepEqual(Object.keys(item), ['kind', 'text', 'url'])
})

test('inbox: unapproved PRs, waiting deployments, "Persona" and "Waiting for human"', () => {
  const runs = [{ name: 'Deploy', head_sha: 'abcdef1234', html_url: 'https://github.com/r/1' }]
  const items = buildInbox(data(), { runs, account: 'workampo-dev' })
  assert.deepEqual(
    items.map((item) => item.text),
    [
      'PR #41 to review: chore(deps): update biome',
      'Deployment waiting for approval: Deploy abcdef1',
      '#12 Invite by email: Espera a: Persona',
      '#4 [PRD] Team Working foundation: approve the slicing',
    ],
  )
  assert.ok(items.every((item) => item.url.startsWith('https://')))
})
