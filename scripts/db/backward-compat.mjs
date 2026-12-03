// The previous code against the new schema (ADR-0033, rule 3): the base's integration tests run
// with this branch's migrations. Part of `pnpm check:ci`; a branch without new migrations skips it.
//   node scripts/db/backward-compat.mjs
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseNameStatus } from '../checks/context.mjs'
import { isMigration } from '../checks/migrations.mjs'
import { main, ROOT } from './d1.mjs'
import { EXCEPTION, headersOf } from './lint-migrations.mjs'

const MIGRATIONS = join('packages', 'db', 'migrations')

export function newMigrations(entries) {
  return entries
    .filter(({ status, paths }) => status === 'A' && isMigration(paths[0]))
    .map(({ paths }) => paths[0])
}

export function compatPlan(files, readText) {
  if (!files.length)
    return { action: 'skip', reason: 'No new migration: backward compatibility skipped.' }
  const excepted = files.filter((file) =>
    headersOf(readText(file)).includes(`-- contract: ${EXCEPTION}`),
  )
  if (excepted.length)
    return {
      action: 'skip',
      reason: `Backward compatibility skipped by the ${EXCEPTION}: ${excepted.join(', ')}.`,
    }
  return { action: 'run' }
}

// Started through `pnpm check:ci`, npm_execpath is pnpm's own script: Node cannot spawn pnpm.cmd without a shell.
function run(command, args, options = {}) {
  const [file, fileArgs] =
    command === 'pnpm' && process.env.npm_execpath
      ? [process.execPath, [process.env.npm_execpath, ...args]]
      : [command, args]
  return execFileSync(file, fileArgs, { cwd: ROOT, encoding: 'utf8', ...options })
}

function runBaseTests(base) {
  const dir = mkdtempSync(join(tmpdir(), 'backward-compat-'))
  const visible = { cwd: dir, stdio: 'inherit' }
  try {
    run('git', ['worktree', 'add', '--detach', dir, base], { stdio: 'inherit' })
    rmSync(join(dir, MIGRATIONS), { recursive: true, force: true })
    cpSync(join(ROOT, MIGRATIONS), join(dir, MIGRATIONS), { recursive: true })
    run('pnpm', ['install', '--frozen-lockfile', '--prefer-offline'], visible)
    // Only the suites that read D1, and Vitest directly: worktrees share turbo's cache, and the
    // migrations are no input of these tests, so turbo would replay the base's old result.
    run(
      'pnpm',
      ['--filter', '@workampo/core', 'exec', 'vitest', 'run', '--project', 'core-api'],
      visible,
    )
    run('pnpm', ['--filter', '@workampo/api', 'exec', 'vitest', 'run'], visible)
  } finally {
    run('git', ['worktree', 'remove', '--force', dir], { stdio: 'inherit' })
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main(() => {
    // CI checks out with full history, so origin/master exists; without it this fails loudly.
    const base = run('git', ['merge-base', 'origin/master', 'HEAD']).trim()
    const entries = parseNameStatus(run('git', ['diff', '--name-status', '-z', base, 'HEAD']))
    const plan = compatPlan(newMigrations(entries), (file) =>
      readFileSync(join(ROOT, file), 'utf8'),
    )
    if (plan.action === 'skip') return console.log(plan.reason)
    runBaseTests(base)
    console.log('Backward compatibility ok: the base passes with the new migrations.')
  })
