// What the CI tests for each change (turbo.json), in a copy like the one actions/checkout leaves:
// a detached commit with origin/master and no local master.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { appendFileSync, copyFileSync, mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const TURBO = createRequire(import.meta.url).resolve('turbo/bin/turbo')
const PR_BASE = 'refs/remotes/origin/master'
const E2E = ['@workampo/api#e2e', '@workampo/web#e2e']

// A hook exports GIT_DIR, which would send these commits to the real repo; TURBO_* could move the base.
const env = {
  ...Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !/^(GIT|TURBO|GITHUB)_/.test(name)),
  ),
  GITHUB_ACTIONS: 'true',
  GITHUB_BASE_REF: 'master',
}

const copy = mkdtempSync(join(tmpdir(), 'affected-'))
const git = (...args) =>
  execFileSync(
    'git',
    ['-c', 'user.name=test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false']
      .concat(['-c', `core.hooksPath=${join(copy, 'no-hooks')}`])
      .concat(args),
    { cwd: copy, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  )

before(() => {
  git('clone', '--quiet', '--shared', ROOT, '.')
  git('checkout', '--quiet', '--detach')
  for (const branch of git('for-each-ref', '--format=%(refname)', 'refs/heads').split('\n'))
    if (branch) git('update-ref', '-d', branch)
  // The one of the working folder, so the test sees it before it is committed.
  copyFileSync(join(ROOT, 'turbo.json'), join(copy, 'turbo.json'))
  git('commit', '--quiet', '--allow-empty', '-am', 'base')
  git('update-ref', PR_BASE, 'HEAD')
})

after(() => rmSync(copy, { recursive: true, force: true, maxRetries: 5 }))

// The tasks that a PR changing only this file runs.
function affected(file, tasks) {
  git('checkout', '--quiet', '--detach', PR_BASE)
  appendFileSync(join(copy, file), '\n')
  git('commit', '--quiet', '-am', file)
  return selected(tasks)
}

function selected(tasks, ...options) {
  const args = [TURBO, 'run', ...tasks, '--affected', '--dry=json', ...options]
  const plan = execFileSync(process.execPath, args, {
    cwd: copy,
    env,
    encoding: 'utf8',
    // It lists every file each task reads: over the 1 MB a command may answer by default.
    maxBuffer: 2 ** 28,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  return JSON.parse(plan)
    .tasks.filter((task) => task.command !== '<NONEXISTENT>')
    .map((task) => task.taskId)
}

const runsE2e = (tasks) => E2E.every((task) => tasks.includes(task))

test('a change of the docs, the rules or the console runs nothing of the packages', () => {
  for (const file of ['AGENTS.md', 'docs/README.md', 'scripts/go/go.mjs'])
    assert.deepEqual(affected(file, ['typecheck', 'lint', 'test', 'e2e']), [], file)
})

test('a change of the code, or of what the journeys use, runs e2e whole', () => {
  for (const file of [
    'modules/_core/src/i18n/load-namespace.ts',
    'packages/db/package.json',
    'e2e/support/acceptance-support.ts',
    'pnpm-lock.yaml',
    'package.json',
    'turbo.json',
    'scripts/db/seed/seed.mjs',
    'scripts/checks/parts/parts.mjs',
    '.github/workflows/e2e.yml',
  ])
    assert.ok(runsE2e(affected(file, ['e2e'])), file)
})

test('a file read from outside its package runs the tasks that read it', () => {
  for (const [file, task] of [
    ['docs/design/patterns.md', '@workampo/ui#test'],
    ['apps/api/src/index.ts', '@workampo/core#test'],
    ['packages/ui/package.json', '@workampo/web#typecheck'],
  ])
    assert.ok(affected(file, ['typecheck', 'test']).includes(task), `${file} → ${task}`)
})

// The parts of `check` (parts/parts.mjs): the tests of the core go apart from the others'.
test('without the core, the tests are the same ones but its own', () => {
  const core = '@workampo/core#test'
  const all = affected('packages/ui/package.json', ['test'])
  const others = selected(['test'], '--filter=!@workampo/core')
  const tests = (tasks) => tasks.filter((task) => task.endsWith('#test')).toSorted()
  assert.ok(all.includes(core))
  assert.deepEqual(tests([...others, core]), tests(all))
})

test('with no master to compare with, everything runs', () => {
  affected('AGENTS.md', ['e2e'])
  git('update-ref', '-d', PR_BASE)
  assert.ok(runsE2e(selected(['e2e'])))
})
