import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const hook = fileURLToPath(new URL('../../.claude/hooks/protect-acceptance.mjs', import.meta.url))
const run = (event) =>
  spawnSync(process.execPath, [hook], { input: JSON.stringify(event), encoding: 'utf8' }).status
const write = (file_path, agent_type) => ({
  tool_name: 'Write',
  tool_input: { file_path, content: 'x' },
  ...(agent_type ? { agent_type } : {}),
})
const scenario = 'apps/web/e2e/acceptance/invite.spec.ts'

test('the orchestrator (no agent_type) is blocked', () => {
  assert.equal(run(write(scenario)), 2)
})

test('the implementer and any other subagent are blocked', () => {
  assert.equal(run(write(scenario, 'implementer')), 2)
  assert.equal(run(write(scenario, 'general-purpose')), 2)
})

test('the test designer is allowed', () => {
  assert.equal(run(write(scenario, 'test-designer')), 0)
})

test('paths with .., upper case and trailing dots or spaces are still caught', () => {
  for (const p of [
    'apps/web/src/../e2e/acceptance/a.spec.ts',
    'apps/API/E2E/Acceptance/a.spec.ts',
    'apps/web/e2e./acceptance /a.spec.ts',
  ])
    assert.equal(run(write(p, 'implementer')), 2, p)
})

test('other paths and notebooks outside acceptance pass; bad input fails closed', () => {
  assert.equal(run(write('apps/web/e2e/journeys/a.spec.ts')), 0)
  assert.equal(run({ tool_input: { notebook_path: 'docs/a.ipynb' } }), 0)
  assert.equal(
    spawnSync(process.execPath, [hook], { input: 'not json', encoding: 'utf8' }).status,
    2,
  )
})
