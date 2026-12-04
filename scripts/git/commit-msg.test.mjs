import assert from 'node:assert/strict'
import { test } from 'node:test'
import { refsTicket } from '../../commitlint.config.mjs'
import { currentBranch, ticketEnv } from './commit-msg.mjs'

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

test('the branch is read even before its first commit, and a detached HEAD gives none', async () => {
  const { mkdtempSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { execFileSync } = await import('node:child_process')
  const dir = mkdtempSync(join(tmpdir(), 'commit-msg-'))
  // Inside a git hook GIT_DIR and GIT_INDEX_FILE point at the real repo, not at dir.
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')))
  // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
  const inRepo = (file, args, options) => execFileSync(file, args, { ...options, cwd: dir, env })
  execFileSync('git', ['init', '-q', '-b', 'feature/198-first-commit'], { cwd: dir, env })

  assert.equal(currentBranch(inRepo), 'feature/198-first-commit')
  assert.equal(
    currentBranch(() => {
      throw new Error('detached')
    }),
    '',
  )
})
