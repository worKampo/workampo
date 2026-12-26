// The previous code against the new schema (ADR-0033, rule 3): the base's integration tests run
// with this branch's migrations. Part of `pnpm check:ci`; a branch without new migrations skips it.
// The pre-commit runs it too when a migration is staged (note 618), naming the staged migrations, which
// base..HEAD does not see yet, and the branch, which its copy of the staged files has detached.
//   node scripts/db/backward-compat/backward-compat.mjs [--branch <name>] [<staged migration>...]
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseNameStatus } from '../../checks/context/context.git-output.mjs'
import { branchTicket } from '../../checks/context/context.mjs'
import { isMigration } from '../../checks/migrations/migrations.mjs'
import { copyEnv } from '../../git/staged-copy/staged-copy.mjs'
import { main, ROOT } from '../_shared/d1.mjs'
import { EXCEPTION, exceptionGranted, headersOf } from '../lint-migrations/lint-migrations.mjs'

const MIGRATIONS = join('packages', 'db', 'migrations')

// Git may pair a new migration with a deleted one as a rename: its new path is new too.
export function newMigrations(entries) {
  return entries
    .filter(({ status, paths }) => 'AR'.includes(status) && isMigration(paths.at(-1)))
    .map(({ paths }) => paths.at(-1))
}

// Skips only for the base's grant to this branch's own ticket; anything else runs the test, so it
// fails closed even outside `check:ci`.
export function compatPlan(files, { readText, baseAdr0033, branchTicket }) {
  if (!files.length)
    return { action: 'skip', reason: 'No new migration: backward compatibility skipped.' }
  const excepted = files.filter((file) => {
    const headers = headersOf(readText(file)).map((line) => line.trim())
    const ticket = Number(/^-- ticket: #(\d+)/.exec(headers[0] ?? '')?.[1])
    return (
      headers.includes(`-- contract: ${EXCEPTION}`) &&
      ticket === branchTicket &&
      exceptionGranted(baseAdr0033, ticket)
    )
  })
  // The excepted migration breaks the base by design, so the others cannot be tested beside it.
  if (excepted.length && excepted.length < files.length)
    throw new Error(
      `The ${EXCEPTION} skips the test only when every new migration has it: move ${files
        .filter((file) => !excepted.includes(file))
        .join(', ')} to another PR.`,
    )
  if (excepted.length)
    return {
      action: 'skip',
      reason: `Backward compatibility skipped by the ${EXCEPTION}: ${excepted.join(', ')}.`,
    }
  return { action: 'run' }
}

export function compatArgs(argv) {
  const at = argv.indexOf('--branch')
  const branch = at === -1 ? null : argv[at + 1]
  return { branch, staged: argv.filter((arg, i) => i !== at && i !== at + 1 && isMigration(arg)) }
}

// Started through `pnpm check:ci`, npm_execpath is pnpm's own script: Node cannot spawn pnpm.cmd without a shell.
// biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
function run(command, args, options = {}) {
  const [file, fileArgs] =
    command === 'pnpm' && process.env.npm_execpath
      ? [process.execPath, [process.env.npm_execpath, ...args]]
      : [command, args]
  return execFileSync(file, fileArgs, { cwd: ROOT, encoding: 'utf8', ...options })
}

// A base `it.fails` is a red test of code the base does not have yet (the first wave of a ticket,
// docs/process/cycle.md): it says nothing of the previous code, and the branch that brings that code makes it pass.
// So the base runs it skipped.
const PENDING = /\b(it|test)\.fails\(/g

export function skipPending(text) {
  return text.replace(PENDING, '$1.skip(')
}

function skipPendingTests(dir) {
  let files = ''
  try {
    files = run('git', [
      '-C',
      dir,
      'grep',
      '-l',
      '-E',
      '(it|test)\\.fails\\(',
      '--',
      'modules',
      'apps',
    ])
  } catch (error) {
    // git grep exits 1 when nothing matches.
    if (error.status !== 1) throw error
  }
  for (const file of files.split('\n').filter(Boolean)) {
    const path = join(dir, file)
    writeFileSync(path, skipPending(readFileSync(path, 'utf8')))
  }
}

const realIo = {
  run,
  tempDir: () => mkdtempSync(join(tmpdir(), 'backward-compat-')),
  remove: (path) => rmSync(path, { recursive: true, force: true }),
  copy: (from, to) => cpSync(from, to, { recursive: true }),
  migrations: join(ROOT, MIGRATIONS),
  skipPending: skipPendingTests,
}

// Throws when the base's tests fail against `io.migrations`.
// From the pre-commit, without the hook's GIT_INDEX_FILE and GIT_DIR: `worktree add` would write
// the new worktree's index over the commit's.
export function runBaseTests(base, io = realIo) {
  const dir = io.tempDir()
  const env = copyEnv(io.env ?? process.env)
  const quiet = { stdio: 'inherit', env }
  const visible = { cwd: dir, ...quiet }
  let added = false
  try {
    io.run('git', ['worktree', 'add', '--detach', dir, base], quiet)
    added = true
    io.remove(join(dir, MIGRATIONS))
    io.copy(io.migrations, join(dir, MIGRATIONS))
    io.skipPending(dir)
    io.run('pnpm', ['install', '--frozen-lockfile', '--prefer-offline'], visible)
    // Only the suites that read D1, and Vitest directly: worktrees share turbo's cache, so turbo
    // could replay a result cached from another checkout.
    io.run(
      'pnpm',
      ['--filter', '@workampo/core', 'exec', 'vitest', 'run', '--project', 'core-api'],
      visible,
    )
    // The Worker serves the web's build, and a new worktree has none: without it / and /docs answer 404.
    io.run('pnpm', ['exec', 'turbo', 'run', 'build', '--filter=@workampo/api^...'], visible)
    io.run('pnpm', ['--filter', '@workampo/api', 'exec', 'vitest', 'run'], visible)
  } finally {
    // A failed `worktree add` leaves nothing to remove; a failed removal (a Windows file lock)
    // must not hide the error that ended the run.
    try {
      if (added) io.run('git', ['worktree', 'remove', '--force', dir], quiet)
    } catch (error) {
      console.error(`Could not remove the worktree ${dir}: ${error.message}`)
    }
    io.remove(dir)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main(() => {
    // CI checks out with full history, so origin/master exists; without it this fails loudly.
    const base = run('git', ['merge-base', 'origin/master', 'HEAD']).trim()
    const entries = parseNameStatus(run('git', ['diff', '--name-status', '-z', base, 'HEAD']))
    const args = compatArgs(process.argv.slice(2))
    // On a pull_request run HEAD is a detached merge commit: the branch comes from Actions.
    const branch =
      args.branch ||
      process.env.GITHUB_HEAD_REF ||
      run('git', ['rev-parse', '--abbrev-ref', 'HEAD']).trim()
    const files = [...new Set([...newMigrations(entries), ...args.staged])]
    const plan = compatPlan(files, {
      readText: (file) => readFileSync(join(ROOT, file), 'utf8'),
      baseAdr0033: run('git', ['show', `${base}:docs/adr/0033-expand-contract-migrations.md`]),
      branchTicket: branchTicket(branch),
    })
    if (plan.action === 'skip') return console.log(plan.reason)
    runBaseTests(base)
    console.log('Backward compatibility ok: the base passes with the new migrations.')
  })
