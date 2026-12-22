// The pre-commit's copy of what is staged: when the disk holds changes that are not staged (another
// agent's half work in the same folder), the checks run on a copy of HEAD plus the staged changes,
// so only what is committed is checked. The copy is a detached worktree beside the folder,
// `<folder>-staged`, like the ticket folders (not inside the git dir: Vite refuses any path under
// `.git/`; not in the temp folder: the desktop app virtualises it), one per folder, reused by every
// commit: its node_modules are installed once (about a minute) and refreshed in a second after that.
import { execFileSync } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { runner } from '../../checks/quiet-check/quiet-check.mjs'

// What git exports to a hook: they point at the folder's index and git dir, never the copy's.
const GIT_HOOK_ENV = ['GIT_INDEX_FILE', 'GIT_DIR', 'GIT_WORK_TREE', 'GIT_PREFIX', 'GIT_COMMON_DIR']

export function copyEnv(env = process.env) {
  return Object.fromEntries(Object.entries(env).filter(([key]) => !GIT_HOOK_ENV.includes(key)))
}

// Paths on disk that differ from the index, untracked ones included (not the ignored ones).
export function unstagedPaths(git = gitText) {
  return [
    ...git(['diff', '--name-only', '-z']).split('\0'),
    ...git(['ls-files', '--others', '--exclude-standard', '-z']).split('\0'),
  ].filter(Boolean)
}

/**
 * Brings the copy to HEAD plus the staged changes and returns its folder. `run(command, { args,
 * cwd, env })` runs a command; git calls in the copy run without the hook's GIT_* variables.
 */
export function stagedCopy({ root, run = runIn, log = console.log }) {
  const dir = join(dirname(root), `${basename(root)}-staged`)
  const head = gitText(['rev-parse', 'HEAD'], root).trim()
  const env = copyEnv()

  if (!existsSync(join(dir, '.git'))) {
    if (existsSync(dir))
      throw new Error(`${dir} exists but is not a worktree: remove it and commit again.`)
    log(`Unstaged changes on disk: creating the copy of the staged files in ${dir} (once).`)
    run('git', { args: ['worktree', 'prune'], cwd: root, env })
    run('git', { args: ['worktree', 'add', '--detach', dir, head], cwd: root, env })
  } else {
    // checkout --force and clean throw away work: only on the copy this hook made.
    if (!isOwnCopy(worktrees(root), dir))
      throw new Error(
        `${dir} is not this folder's staged copy (a detached worktree of this repo): move it away and commit again.`,
      )
    run('git', { args: ['checkout', '--detach', '--force', '--quiet', head], cwd: dir, env })
    // Not -x: node_modules and the tools' caches stay.
    run('git', { args: ['clean', '-fdq'], cwd: dir, env })
  }

  const changes = stagedChanges(root)
  for (const { path } of changes.filter((c) => c.status === 'D'))
    rmSync(join(dir, path), { force: true })
  // checkout-index writes from the index the hook sees, with its modes and symlinks, any size.
  const written = changes.filter((c) => c.status !== 'D').map((c) => `${c.path}\0`)
  if (written.length)
    execFileSync(
      'git',
      ['checkout-index', '--force', '-z', '--stdin', `--prefix=${dir.replaceAll('\\', '/')}/`],
      { cwd: root, input: written.join('') },
    )

  run('pnpm', {
    args: ['install', '--prefer-offline', '--frozen-lockfile', '--ignore-scripts'],
    cwd: dir,
    env,
  })
  return dir
}

const samePath = (a, b) => {
  const norm = (path) => resolve(path).replaceAll('\\', '/').replace(/\/$/, '')
  return process.platform === 'win32'
    ? norm(a).toLowerCase() === norm(b).toLowerCase()
    : norm(a) === norm(b)
}

// `git worktree list --porcelain`: blocks of `worktree <path>`, then `HEAD`, then `detached` or `branch`.
export function isOwnCopy(porcelain, dir) {
  return porcelain
    .split(/\r?\n\r?\n/)
    .map((block) => block.split(/\r?\n/))
    .some(
      (lines) =>
        lines[0]?.startsWith('worktree ') &&
        samePath(lines[0].slice('worktree '.length), dir) &&
        lines.includes('detached'),
    )
}

const worktrees = (root) => gitText(['worktree', 'list', '--porcelain'], root)

// The staged changes against HEAD, renames as a deletion and an addition. Read with the hook's
// GIT_INDEX_FILE: `git commit -a` or `git commit <paths>` stages into a temporary index.
function stagedChanges(root) {
  const fields = gitText(['diff', '--cached', '--name-status', '--no-renames', '-z'], root)
    .split('\0')
    .filter(Boolean)
  const changes = []
  for (let i = 0; i + 1 < fields.length; i += 2)
    changes.push({ status: fields[i][0], path: fields[i + 1] })
  return changes
}

function gitText(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
}

function runIn(command, { args, cwd, env }) {
  const { status, output } = runner({ cwd, env })(command, args)
  if (status !== 0) throw new Error(`${command} ${args.join(' ')} failed in ${cwd}:\n${output}`)
}
