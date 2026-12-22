import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { commitArgs, messageOf, words } from './commit-command.mjs'

test('words follow plain shell quoting and give up on what the shell computes', () => {
  assert.deepEqual(words(`git commit -m "a \\"b\\"" -m 'c d'`), [
    'git',
    'commit',
    '-m',
    'a "b"',
    '-m',
    'c d',
  ])
  assert.deepEqual(words('cd x && git commit -q'), ['cd', 'x', '&&', 'git', 'commit', '-q'])
  assert.equal(words('git commit -m "$(cat <<EOF\nx\nEOF\n)"'), null)
  assert.equal(words('git commit -m "$MSG"'), null)
  assert.equal(words('git commit -m "open'), null)
})

test('the message of a git commit comes from -m (joined as paragraphs), --message= or -F', () => {
  const read = (file) => `from ${file}`
  const message = (line) => messageOf(commitArgs(line), read)
  assert.equal(message('git commit -m "fix: x" -m "Refs: #5"'), 'fix: x\n\nRefs: #5\n')
  assert.equal(message('git add . && git commit -q --message="fix: y"'), 'fix: y\n')
  assert.equal(message('git commit -am "fix: z"'), 'fix: z\n')
  assert.equal(message('git -C ../t commit -F msg.txt'), 'from msg.txt')
  assert.equal(commitArgs('git -C ../t commit -F msg.txt').dir, '../t')
})

test('no message at hand gives none: an editor, --no-edit, -F - or no git commit', () => {
  const read = () => 'x'
  assert.equal(messageOf(commitArgs('git commit'), read), null)
  assert.equal(messageOf(commitArgs('git commit --amend --no-edit'), read), null)
  assert.equal(messageOf(commitArgs('git commit -F -'), read), null)
  assert.equal(commitArgs('git log --grep commit'), null)
  assert.equal(commitArgs('echo git commit -m x'), null)
})

test('after a change of folder, or with --trailer, the line gives none: commit-msg checks it', () => {
  assert.equal(commitArgs('cd ../b && git commit -m "feat: x" -m "Refs: #6"'), null)
  assert.equal(commitArgs('Set-Location ../b; git commit -m "feat: x"'), null)
  assert.equal(commitArgs('git commit -m "feat: x" --trailer "Refs: #576"'), null)
  assert.equal(commitArgs('git commit -m "feat: x" --trailer=Refs:#576'), null)
  assert.deepEqual(commitArgs('git add . && git commit -m "feat: x"').messages, ['feat: x'])
})

// Every git call drops GIT_*: inside the pre-commit hook of a linked worktree, GIT_DIR points at the
// real repo (docs/learnings.md).
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')))
const hook = fileURLToPath(new URL('../../../.claude/hooks/commit-message.mjs', import.meta.url))
const repo = mkdtempSync(join(tmpdir(), 'commit-message-'))
execFileSync('git', ['init', '-q', '-b', 'feature/576-x'], { cwd: repo, env })
const runHook = (command) =>
  spawnSync(process.execPath, [hook], {
    input: JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd: repo }),
    env,
    encoding: 'utf8',
  })

test('the hook stops a git commit whose message fails, with the reason and pnpm work commit', () => {
  const result = runHook('git commit -m "Empresa: unit tree" -m "Refs: #576"')
  assert.equal(result.status, 2)
  assert.match(result.stderr, /subject-case|type-enum/)
  assert.match(result.stderr, /pnpm work commit/)
  assert.equal(runHook('git commit -m "feat: unit tree" -m "Refs: #9"').status, 2)
})

test('the hook lets a good message through, and anything it cannot read', () => {
  assert.equal(runHook('git commit -m "feat(companies): unit tree" -m "Refs: #576"').status, 0)
  writeFileSync(join(repo, 'msg.txt'), 'feat: unit tree\n\nRefs: #576\n')
  assert.equal(runHook('git commit -F msg.txt').status, 0)
  assert.equal(runHook('git commit --amend --no-edit').status, 0)
  assert.equal(runHook('pnpm check').status, 0)
})
