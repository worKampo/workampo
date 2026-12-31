import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { validate } from './project-check.mjs'

const valid = readFileSync(new URL('../../../project.yaml', import.meta.url), 'utf8')

test('the real profile is valid', () => {
  assert.deepEqual(validate(valid), [])
})

test('rejects a token-shaped value', () => {
  const errors = validate(`${valid}\nleak: ghp_${'a'.repeat(36)}\n`)
  assert.ok(errors.some((e) => e.startsWith('looks like a secret')))
})

test('rejects an email that is not a GitHub noreply', () => {
  assert.ok(
    validate(valid.replace('workampo-dev@users.noreply.github.com', 'someone@example.com')).length,
  )
})

test('requires the three environments', () => {
  assert.ok(validate(valid.replace(/^ {2}stg:[\s\S]*?(?=^ {2}prod:)/m, '')).length)
})

test('requires whether there are customers, as true or false', () => {
  for (const line of ['', 'customers:', 'customers: "false"', 'customers: no one'])
    assert.ok(
      validate(valid.replace(/^customers: .*$/m, line)).some((e) => e.startsWith('customers')),
      line,
    )
})

test('rejects a token hidden with YAML escapes', () => {
  const escaped = [...`ghp_${'a'.repeat(36)}`]
    .map((c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)
    .join('')
  const errors = validate(valid.replace('agents: AGENTS.md', `agents: "${escaped}"`))
  assert.ok(errors.some((e) => e.startsWith('looks like a secret')))
})

test('a commit email that is not text is reported, not thrown', () => {
  const errors = validate(valid.replace(/commitEmail: .*/, 'commitEmail: [1, 2]'))

  assert.ok(errors.some((e) => e.startsWith('github.commitEmail')))
})

// Ticket 262: the `workspace` section, the default folder of each logical name.
const WORKSPACE_BLOCK =
  'workspace:\n  ticket: ../wip-a\n  prototype: ../proto-b\n  reference: ../ref-c\n'
const withoutWorkspace = valid.replace(/^workspace:\n(?:[ \t]+.*\n?|#.*\n?|\n)*/m, '')
const withWorkspace = (block) => `${withoutWorkspace.trimEnd()}\n\n${block}`

test('workspace: a section with the three names as relative paths is valid', () => {
  assert.deepEqual(validate(withWorkspace(WORKSPACE_BLOCK)), [])
})

test('workspace: the section is required', () => {
  const errors = validate(withoutWorkspace)
  assert.ok(
    errors.some((e) => e.includes('workspace')),
    errors.join('\n'),
  )
})

for (const [name, block] of [
  ['a missing name', 'workspace:\n  ticket: ../wip-a\n  prototype: ../proto-b\n'],
  ['an unknown name', `${WORKSPACE_BLOCK}  extra: ../x\n`],
  ['a non-string', WORKSPACE_BLOCK.replace('../wip-a', '3')],
  ['a leading slash', WORKSPACE_BLOCK.replace('../wip-a', '/srv/wip')],
  ['a leading backslash', WORKSPACE_BLOCK.replace('../wip-a', "'\\wip'")],
  ['a drive letter', WORKSPACE_BLOCK.replace('../wip-a', `'${['D', ':'].join('')}/wip'`)],
  ['a home path', WORKSPACE_BLOCK.replace('../wip-a', '~/wip')],
  ['an empty path', WORKSPACE_BLOCK.replace('../wip-a', "''")],
])
  test(`workspace: ${name} is rejected`, () => {
    const errors = validate(withWorkspace(block))
    // On the field, as `github.commitEmail`, not a root "Unrecognized key".
    assert.ok(
      errors.some((e) => e.startsWith('workspace')),
      errors.join('\n'),
    )
  })

test('go.agent, who builds the tickets, is a command line', () => {
  for (const line of ['', '7']) {
    const text = valid.replace(/^( {2}agent:) .*$/m, `$1 ${line}`)
    assert.ok(validate(text).some((e) => e.startsWith('go.agent')))
  }
})

test('an environment lists its queues by name, and a name that is not a queue name is reported', () => {
  assert.match(valid, /queues: \[copies-stg, copies-dlq-stg\]/)
  const errors = validate(valid.replace('copies-dlq-stg', 'Copies DLQ'))

  assert.ok(
    errors.some((e) => e.startsWith('environments.stg.queues')),
    errors.join('\n'),
  )
})
