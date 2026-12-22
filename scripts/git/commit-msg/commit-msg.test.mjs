import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { refsTicket } from '../../../commitlint.config.mjs'
import { currentBranch, lintMessage, ticketEnv } from './commit-msg.mjs'

test('a ticket branch passes its number to commitlint', () => {
  assert.deepEqual(ticketEnv('feature/198-the-local-commit-msg-hook'), { TICKET: '198' })
  assert.deepEqual(ticketEnv('bugfix/201-a-cached-web-build'), { TICKET: '201' })
  assert.deepEqual(ticketEnv('hotfix/7-x'), { TICKET: '7' })
})

test('master, a renovate branch and a detached HEAD pass no ticket, as before', () => {
  for (const branch of ['master', 'renovate/vite-8.x', 'HEAD', ''])
    assert.deepEqual(ticketEnv(branch), {}, branch)
})

test('with the branch ticket, a message without its Refs or with another fails', () => {
  const { TICKET } = ticketEnv('feature/198-the-local-commit-msg-hook')
  const check = (raw) => refsTicket({ raw }, 'always', TICKET)[0]

  assert.equal(check('fix: x\n\nRefs: #198\n'), true)
  assert.equal(check('fix: x\n\nTicket #198\n'), false)
  assert.equal(check('fix: x\n\nRefs: #93\n'), false)
})

// Every git call of these tests drops GIT_*: inside the pre-commit hook of a linked worktree,
// GIT_DIR points at the real repo, and `git init` elsewhere re-initialised it as bare.
const withoutGit = (env) =>
  Object.fromEntries(Object.entries(env).filter(([k]) => !k.startsWith('GIT_')))

function newRepoBranch() {
  const dir = mkdtempSync(join(tmpdir(), 'commit-msg-'))
  const env = withoutGit(process.env)
  // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
  const inRepo = (file, args, options) => execFileSync(file, args, { ...options, cwd: dir, env })
  execFileSync('git', ['init', '-q', '-b', 'feature/198-first-commit'], { cwd: dir, env })
  return currentBranch(inRepo)
}

test('the branch is read even before its first commit, and a detached HEAD gives none', () => {
  assert.equal(newRepoBranch(), 'feature/198-first-commit')
  assert.equal(
    currentBranch(() => {
      throw new Error('detached')
    }),
    '',
  )
})

test('inside a worktree hook the test leaves the real repo as it is', () => {
  const root = mkdtempSync(join(tmpdir(), 'commit-msg-hook-'))
  const env = withoutGit(process.env)
  const git = (...args) => execFileSync('git', args, { cwd: root, env, encoding: 'utf8' }).trim()
  git('init', '-q', '-b', 'master', 'main')
  const author = ['-c', 'user.name=t', '-c', 'user.email=t@example.test']
  git('-C', 'main', ...author, 'commit', '-q', '--allow-empty', '-m', 'x', '--no-verify')
  git('-C', 'main', 'worktree', 'add', '-q', join(root, 'wt'), '-b', 'feature/1-x')
  const gitDir = git('-C', join(root, 'wt'), 'rev-parse', '--absolute-git-dir')
  const saved = { GIT_DIR: process.env.GIT_DIR, GIT_INDEX_FILE: process.env.GIT_INDEX_FILE }
  Object.assign(process.env, { GIT_DIR: gitDir, GIT_INDEX_FILE: join(gitDir, 'index') })
  try {
    assert.equal(newRepoBranch(), 'feature/198-first-commit')
  } finally {
    for (const [key, value] of Object.entries(saved))
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
  }
  assert.equal(git('-C', 'main', 'config', '--get', 'core.bare'), 'false')
})

test("lintMessage is the hook's check: the config, the branch ticket and git comments", async () => {
  assert.equal((await lintMessage('feat(x): y\n\nRefs: #5\n', { ticket: '5' })).valid, true)
  assert.equal(
    (await lintMessage('feat(x): y\n\n# a git comment\nRefs: #5\n', { ticket: '5' })).valid,
    true,
  )
  const upper = await lintMessage('feat(x): Empresa y\n\nRefs: #5\n', { ticket: '5' })
  assert.equal(upper.valid, false)
  assert.ok(upper.errors.some((error) => error.startsWith('subject-case')))
  const other = await lintMessage('feat(x): y\n\nRefs: #6\n', { ticket: '5' })
  assert.ok(other.errors.some((error) => error.startsWith('refs-ticket')))
})

test('a valid message is checked in well under a second once the config is loaded', async () => {
  await lintMessage('feat: warm\n\nRefs: #5\n', { ticket: '5' })
  const start = performance.now()
  await lintMessage('feat(x): y\n\nRefs: #5\n', { ticket: '5' })
  assert.ok(performance.now() - start < 1000)
})
