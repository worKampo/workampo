// The pre-commit hook: gitleaks runs beside it in lefthook.yml; this runs, of `pnpm check`, only what the
// staged files touch. The full `pnpm check` runs once in `pnpm work pr`, before the PR, and in CI (plan of
// 2026-12-19; ADR-0017 Update). With changes on disk that are not staged, the checks run on a copy of
// HEAD plus the staged changes (staged-copy.mjs), so another agent's half work never blocks a commit.
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isMigration } from '../../checks/migrations/migrations.mjs'
import { quietCheck, run, runner } from '../../checks/quiet-check/quiet-check.mjs'
import { crlfOnDisk } from '../line-endings/line-endings.mjs'
import { copyEnv, stagedCopy, unstagedPaths } from '../staged-copy/staged-copy.mjs'

const DOC = /\.(md|png|jpe?g|webp|gif|svg)$/i
const CODE = /^(apps|packages|modules)\/[^/]+\/.*\.(ts|tsx|js|jsx|mjs|cjs)$/
const SCRIPT = /^scripts\/([^/]+)\//
// What turbo builds on: a workspace, the shared e2e support, or a root config file (package.json, turbo.json…).
const TURBO_INPUT = /^((apps|packages|modules|e2e)\/|[^/]+\.(json|ya?ml|cjs|mjs|js|ts)$)/
// A workspace's own file: turbo --filter=[HEAD] finds the workspaces it touches. A shared one (e2e/,
// tsconfig.base.json, biome.json…) belongs to no workspace, so the filter would select none.
const WORKSPACE_FILE = /^(apps|packages|modules)\//
// What every test of a workspace builds on without importing it as a source: its Vitest config, its
// setup files, the shared test helpers, and its CSS, which tests read with fs (tokens.css), out of
// the reach of Vitest --changed. A change there runs the workspace's whole suite.
const SHARED_TEST_FILE =
  /(^|\/)(vitest\.config\.[cm]?[jt]s|test\/setup\.[cm]?[jt]sx?)$|\/_shared\/testing\/|\.css$/

// Windows runs these tools through cmd.exe, which takes 8,191 characters at most, their own command
// included: with about 75 long staged paths, or 1,100 of any kind, the step could not even start (note 632).
// Paths longer than this in all are not passed: the step reads the whole repo, as `pnpm check` does.
export const MAX_PATHS_LENGTH = 6000
const pathsOr = (paths, whole) => (paths.join(' ').length > MAX_PATHS_LENGTH ? whole : paths)

// What `pnpm check:repo` runs except the scripts' tests: each one reads the whole repo in a few seconds.
const REPO_CHECKS = [
  ['project.yaml', 'scripts/project/project-check/project-check.mjs'],
  ['conventions', 'scripts/conventions/conventions.mjs'],
  ['agent context paths', 'scripts/agents/check-paths/check-paths.mjs'],
  ['docs and links', 'scripts/docs/check-docs/check-docs.mjs'],
  ['i18n keys', 'scripts/i18n/check-keys/check-keys.mjs'],
  ['migration headers', 'scripts/db/lint-migrations/lint-migrations.mjs'],
]

/**
 * The steps for the staged paths (deleted ones included), in the order `pnpm check` runs them.
 * `exists(path)` says whether a path is still on disk: depcruise cannot open a deleted file.
 * `copy` ({ cacheDir }): the steps run in the copy of the staged files, turbo with the folder's
 * cache, and biome on the staged paths (its `--staged` reads the folder's disk).
 */
export function preCommitSteps(files, { exists = existsSync, copy } = {}) {
  if (files.length === 0) return []
  const onlyDocs = files.every((file) => DOC.test(file))
  const steps = []
  if (!onlyDocs) {
    const inputs = files.filter((file) => TURBO_INPUT.test(file))
    if (inputs.length > 0) steps.push(...turboSteps(inputs, copy))
    // In the copy biome gets the paths; with none (only deletions) it would check the whole copy.
    const biomePaths = copy ? files.filter((file) => exists(file)) : []
    if (!copy || biomePaths.length)
      steps.push({
        name: 'biome',
        command: 'pnpm',
        args: [
          'exec',
          'biome',
          'check',
          ...(copy ? [] : ['--staged']),
          '--no-errors-on-unmatched',
          '--files-ignore-unknown=true',
          ...pathsOr(biomePaths, ['.']),
        ],
      })
    const code = files.filter((file) => CODE.test(file) && exists(file))
    if (code.length > 0)
      steps.push({
        name: 'architecture rules',
        command: 'pnpm',
        args: ['exec', 'depcruise', ...pathsOr(code, ['apps', 'packages', 'modules'])],
      })
  }
  for (const [name, script] of REPO_CHECKS) steps.push({ name, command: 'node', args: [script] })
  const tests = scriptTests(files)
  if (tests.length > 0)
    steps.push({ name: 'scripts tests', command: 'node', args: ['--test', ...tests] })
  // Note 618: the base's tests against the branch's migrations, which only CI ran before (T#591): the
  // staged ones are not in base..HEAD yet, and the copy's detached HEAD has no branch.
  const migrations = files.filter((file) => isMigration(file) && exists(file))
  if (migrations.length)
    steps.push({
      name: 'backward compatibility',
      command: 'node',
      args: [
        'scripts/db/backward-compat/backward-compat.mjs',
        ...(copy?.branch ? ['--branch', copy.branch] : []),
        ...migrations,
      ],
    })
  return steps
}

// Turbo on the touched workspaces. The tests run only those the staged files reach through their
// imports (Vitest --changed: what differs from HEAD, staged or, in the copy, written on disk), unless a
// shared file is touched: then the whole suite, every workspace's for a file of none. The full suite
// runs in `pnpm work pr` and CI (#574).
function turboSteps(inputs, copy) {
  const isShared = inputs.some((file) => !WORKSPACE_FILE.test(file))
  const turbo = (tasks, ...extra) => [
    'exec',
    'turbo',
    'run',
    ...tasks,
    ...(isShared ? [] : ['--filter=[HEAD]']),
    ...(copy ? [`--cache-dir=${copy.cacheDir}`] : []),
    ...extra,
  ]
  if (isShared || inputs.some((file) => SHARED_TEST_FILE.test(file)))
    return [
      {
        name: `typecheck, lint, tests of ${isShared ? 'every workspace' : 'the touched workspaces'}`,
        command: 'pnpm',
        args: turbo(['typecheck', 'lint', 'test']),
      },
    ]
  return [
    {
      name: 'typecheck, lint of the touched workspaces',
      command: 'pnpm',
      args: turbo(['typecheck', 'lint']),
    },
    {
      name: 'tests related to the staged files',
      command: 'pnpm',
      // Turbo passes what follows -- only to the task named here, `vitest run`.
      args: turbo(['test'], '--', '--changed', '--passWithNoTests'),
    },
  ]
}

// The tests of each touched top folder of scripts/; scripts/lib is shared, so it takes all of them.
function scriptTests(files) {
  const folders = new Set(files.map((file) => SCRIPT.exec(file)?.[1]).filter(Boolean))
  if (folders.size === 0) return []
  if (folders.has('lib')) return ['scripts/**/*.test.mjs']
  return [...folders].sort().map((folder) => `scripts/${folder}/**/*.test.mjs`)
}

function stagedFiles() {
  return execFileSync('git', ['diff', '--cached', '--name-only', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter(Boolean)
}

// The copy only when something on disk is not staged: otherwise the disk is what is committed.
function main() {
  const files = stagedFiles()
  const root = process.cwd()
  // A staged file left with CRLF on disk is not what is committed (LF in the index): like an unstaged
  // change, it sends the checks to the copy, and neither the disk nor the index is rewritten (#575).
  const crlf = crlfOnDisk(files, { root })
  if (files.length === 0 || (crlf.length === 0 && unstagedPaths().length === 0))
    return quietCheck(preCommitSteps(files), { run, log: console.log })

  const dir = stagedCopy({ root })
  const why = crlf.length ? `CRLF on disk in ${crlf.join(', ')}` : 'Unstaged changes on disk'
  console.log(`${why}: checking the staged files in ${dir}`)
  const branch = execFileSync('git', ['branch', '--show-current'], { encoding: 'utf8' }).trim()
  const copy = { cacheDir: join(root, '.turbo', 'cache'), branch }
  const exists = (file) => existsSync(join(dir, file))
  return quietCheck(preCommitSteps(files, { exists, copy }), {
    run: runner({ cwd: dir, env: copyEnv() }),
    log: console.log,
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = main()
