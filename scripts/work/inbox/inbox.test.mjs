import assert from 'node:assert/strict'
import { test } from 'node:test'
import { data } from '../work-test-support.mjs'
import { buildInbox } from './inbox.mjs'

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
