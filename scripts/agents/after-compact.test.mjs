import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

// Ticket 502: after a compaction, the SessionStart hook gives the session its "Next" line back.
const hook = fileURLToPath(new URL('../../.claude/hooks/after-compact.mjs', import.meta.url))
// A git hook (pre-commit) exports GIT_DIR and friends, which would point every temp folder at this repo.
const env = Object.fromEntries(
  Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')),
)
const run = (dir) =>
  spawnSync(process.execPath, [hook], {
    input: JSON.stringify({ hook_event_name: 'SessionStart', source: 'compact' }),
    encoding: 'utf8',
    env: { ...env, CLAUDE_PROJECT_DIR: dir },
  })
const folder = (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'after-compact-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}
const git = (dir, ...args) => execFileSync('git', args, { cwd: dir, env, stdio: 'ignore' })

test('prints .work/PROGRESS.md, with its Next line', (t) => {
  const dir = folder(t)
  mkdirSync(join(dir, '.work'))
  writeFileSync(join(dir, '.work', 'PROGRESS.md'), '# Progress\nNext: Build › Implement T3\n')
  const result = run(dir)
  assert.equal(result.status, 0)
  assert.match(result.stdout, /just compacted/)
  assert.match(result.stdout, /Next: Build › Implement T3/)
})

test('on a ticket branch without .work/, points to pnpm work resume', (t) => {
  const dir = folder(t)
  git(dir, 'init', '-q', '-b', 'feature/77-some-ticket')
  const result = run(dir)
  assert.equal(result.status, 0)
  assert.match(result.stdout, /pnpm work resume 77/)
})

test('after pnpm work pr removed .work/, prints its last state from history', (t) => {
  const dir = folder(t)
  git(dir, 'init', '-q', '-b', 'feature/78-other-ticket')
  mkdirSync(join(dir, '.work'))
  writeFileSync(join(dir, '.work', 'PROGRESS.md'), '# Progress\nNext: Deliver › Pull request\n')
  const commit = (message) =>
    git(dir, '-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-q', '-m', message)
  git(dir, 'add', '-A')
  commit('progress')
  git(dir, 'rm', '-q', '-r', '.work')
  commit('remove temporaries')
  const result = run(dir)
  assert.equal(result.status, 0)
  assert.match(result.stdout, /Next: Deliver › Pull request/)
  assert.match(result.stdout, /pnpm work resume 78/)
})

test('outside a ticket (master, or no git) it prints nothing and never fails', (t) => {
  const master = folder(t)
  git(master, 'init', '-q', '-b', 'master')
  for (const dir of [master, folder(t)]) {
    const result = run(dir)
    assert.equal(result.status, 0)
    assert.equal(result.stdout, '')
  }
})

test('project settings compact at 300000 tokens and run the hook after a compaction', () => {
  const settings = JSON.parse(
    readFileSync(new URL('../../.claude/settings.json', import.meta.url), 'utf8'),
  )
  assert.equal(settings.autoCompactWindow, 300000)
  const entry = settings.hooks.SessionStart.find((e) => e.matcher === 'compact')
  assert.ok(
    entry.hooks.some((h) => h.args?.some((a) => a.endsWith('/.claude/hooks/after-compact.mjs'))),
  )
})
