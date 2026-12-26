// Which of the tests the staged files reach a commit runs (note 686). A file that almost everything uses
// (the error codes, a locale) reaches almost the whole suite, and one commit took 10 minutes: over the
// limit, only the tests beside the staged files run, and the full suite runs in `pnpm work pr` and CI.
import { existsSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { runner } from '../../checks/quiet-check/quiet-check.mjs'
import { copyEnv } from '../staged-copy/staged-copy.mjs'

// The most test files a commit runs: at 1 to 3 s a file, by the machine's load, 2 minutes at most.
export const MAX_RELATED_TESTS = 40

// A workspace's own file: turbo --filter=[HEAD] finds the workspaces it touches. A shared one (e2e/,
// tsconfig.base.json, biome.json…) belongs to no workspace, so the filter would select none.
const WORKSPACE_FILE = /^(apps|packages|modules)\//
// What every test of a workspace builds on without importing it as a source: its Vitest config (apps/web's is vite.config.ts), its
// setup files, the shared test helpers, and its CSS, which tests read with fs (tokens.css), out of
// the reach of Vitest --changed. A change there runs the workspace's whole suite.
const SHARED_TEST_FILE =
  /(^|\/)(vite(st)?\.config\.[cm]?[jt]s|test\/setup\.[cm]?[jt]sx?)$|\/_shared\/testing\/|\.css$/

/** Whether some file belongs to no workspace: every workspace builds on it. */
export const isShared = (files) => files.some((file) => !WORKSPACE_FILE.test(file))
/** Whether the tests of these files are the whole suite, not the ones they reach. */
export const runsWholeSuite = (files) =>
  isShared(files) || files.some((file) => SHARED_TEST_FILE.test(file))

/**
 * Over the limit, the reached tests in the very folder of a staged file, not in its subfolders, the staged
 * tests among them; undefined within it: all of them run.
 */
export function testsBeside(files, reached) {
  if (reached.length <= MAX_RELATED_TESTS) return undefined
  const folders = new Set(files.map((file) => posix.dirname(file)))
  return reached.filter((path) => folders.has(posix.dirname(path)))
}

/**
 * The tests as Vitest filters, their paths inside the workspace, in as many groups of `maxLength`
 * characters as they need, one per command line; no group for no test.
 */
export function filterGroups(tests, maxLength) {
  const groups = []
  for (const test of tests) {
    const filter = test.split('/').slice(2).join('/')
    const last = groups.at(-1)
    if (last && [...last, filter].join(' ').length <= maxLength) last.push(filter)
    else groups.push([filter])
  }
  return groups
}

/** The line that says a commit runs only part of the tests it reaches; undefined when it runs them all. */
export function limitLine(files, reached) {
  const beside = testsBeside(files, reached)
  return (
    beside &&
    `The staged files reach ${reached.length} test files, over ${MAX_RELATED_TESTS}: running the ${beside.length} beside them; the rest run in \`pnpm work pr\`.`
  )
}

/** The workspaces whose reached tests are counted: none when the whole suite runs. */
export function countedWorkspaces(files) {
  if (runsWholeSuite(files)) return []
  return [...new Set(files.map((file) => file.split('/').slice(0, 2).join('/')))]
}

/** The test files in the output of `vitest list --filesOnly`: `[project] path`, or the path alone. */
export function listedTests(output) {
  const lines = output.matchAll(/^(?:\[[^\]]+\] )?(\S+\.test\.[cm]?[jt]sx?)\r?$/gm)
  return [...new Set([...lines].map((match) => match[1].replaceAll('\\', '/')))]
}

// By its `test` script, as turbo decides it: apps/web keeps its Vitest config in vite.config.ts.
function hasTests(folder) {
  const manifest = join(folder, 'package.json')
  return existsSync(manifest) && Boolean(JSON.parse(readFileSync(manifest, 'utf8')).scripts?.test)
}

// Without the hook's GIT_* variables, as turbo runs Vitest.
const vitestList = (cwd) =>
  runner({ cwd, env: copyEnv() })('pnpm', ['exec', 'vitest', 'list', '--changed', '--filesOnly'])

/**
 * The test files that `files` reach in the checkout at `root`, as repo paths. Vitest itself lists them,
 * which only follows the imports: 3 to 5 s in modules/_core. When it cannot list them it says so, and
 * there is no limit: the test step shows the failure. `list(folder)` runs it in a workspace.
 */
export function reachedTests(files, { root, list = vitestList, log = console.log }) {
  const reached = []
  for (const workspace of countedWorkspaces(files)) {
    const folder = join(root, workspace)
    if (!hasTests(folder)) continue
    const { status, output } = list(folder)
    if (status !== 0) {
      log(`Could not count the tests of ${workspace}: no limit on this commit's tests.`)
      return []
    }
    reached.push(...listedTests(output).map((path) => `${workspace}/${path}`))
  }
  return reached
}
