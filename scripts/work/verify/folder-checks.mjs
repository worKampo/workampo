// The ticket folder and the running check: on the branch, unchanged, pushed; --pull and the check's mark.
import { join, resolve } from 'node:path'
import { fetchRef } from '../github/push.mjs'

const NEEDS_FULL_RUN = /^(pnpm-lock\.yaml|packages\/db\/migrations\/.*)$/

// The folder as start left it: on the ticket's branch with nothing uncommitted. Read-only.
export function checkFolder({ number, branch, dir, io }) {
  if (!io.exists(dir))
    throw new Error(
      `No ticket folder at ${dir}: pnpm work start ${number} creates it on the branch.`,
    )
  const current = io.run('git', ['-C', dir, 'branch', '--show-current']).trim()
  if (current !== branch)
    throw new Error(
      `The ticket folder ${dir} is on ${current || 'a detached HEAD'}, not ${branch}: pnpm work start ${number} puts it there.`,
    )
  if (io.run('git', ['-C', dir, 'status', '--porcelain', '--untracked-files=all']).trim())
    throw new Error(
      `The ticket folder ${dir} has uncommitted changes: commit and push them, so the check runs the pushed code.`,
    )
}

// Still the checked commit with nothing uncommitted, before the servers start on it.
export function checkUnchanged({ dir, commit, io }) {
  const head = io.run('git', ['-C', dir, 'rev-parse', 'HEAD']).trim()
  const dirty = io.run('git', ['-C', dir, 'status', '--porcelain', '--untracked-files=all']).trim()
  if (head !== commit || dirty)
    throw new Error(
      `The ticket folder ${dir} changed while verify ran (${head === commit ? 'uncommitted changes: an edit, or the install rewrote a tracked file' : `now at ${head.slice(0, 7)}`}): commit and push, then run it again.`,
    )
}

// The person checks exactly what was pushed: HEAD must be origin/<branch>. Returns that commit.
// A failed fetch stops it: a cached origin/<branch> may name a branch that is no longer pushed. A
// dry run fetches nothing and compares with the last fetched one. Over HTTPS with the App token, as
// push does: the folder's origin is the person's SSH remote (note 553).
export function checkPushed({ branch, dir, io, work, config, dryRun }) {
  const ref = `refs/heads/${branch}`
  if (dryRun)
    io.log(`Would run: git fetch <App HTTPS remote> ${ref} (comparing with the last fetched one)`)
  else if (!fetched({ ref, config, io }))
    throw new Error(
      `Could not fetch origin/${branch}: check the network and that the branch is pushed, then run it again.`,
    )
  const pushed = work
    .tryRun(io, {
      command: 'git',
      args: ['-C', dir, 'rev-parse', '--verify', '--quiet', `origin/${branch}`],
    })
    ?.trim()
  if (!pushed)
    throw new Error(`${branch} is not pushed: push it first, so the check runs the pushed code.`)
  const head = io.run('git', ['-C', dir, 'rev-parse', 'HEAD']).trim()
  if (head !== pushed)
    throw new Error(
      `The ticket folder is at ${head.slice(0, 7)} but origin/${branch} is at ${pushed.slice(0, 7)}: push (or pull) first, so the check runs the pushed code.`,
    )
  return head
}

function fetched({ ref, config, io }) {
  try {
    fetchRef({ ref, config, io, act: io.run })
    return true
  } catch {
    return false
  }
}

// Nothing to check out: the servers run the ticket folder itself and reload it; the database is not touched.
export async function pull({ number, branch, dir, io, work, ports, config }) {
  if (!(await io.isServing(`${ports.appUrl}/health`)))
    throw new Error(
      `Nothing answers on ${ports.appUrl}: start the check with pnpm work verify ${number} --fresh-data or --keep-data.`,
    )
  const running = runningCheck(io, ports.app)
  const isHere = Boolean(running?.dir) && resolve(running.dir) === resolve(dir)
  if (!isHere || running.number !== number || running.branch !== branch) {
    let what = 'of an unknown ticket'
    if (running?.dir && !isHere) what = `of ${running.dir}, not the ticket folder`
    else if (running?.number) what = `#${running.number} on ${running.branch}`
    else if (running) what = 'pnpm work run, not a ticket'
    throw new Error(
      `The running check is ${what}: --pull only updates the same ticket's branch. Run pnpm work verify ${number} --fresh-data or --keep-data.`,
    )
  }
  checkFolder({ number, branch, dir, io })
  const head = checkPushed({ branch, dir, io, work, config })
  // Since the full run's commit: those changes need an install or a migration.
  const changed = running.commit
    ? io
        .run('git', ['-C', dir, 'diff', '--name-only', running.commit, 'HEAD'])
        .split('\n')
        .map((path) => path.trim())
        .filter((path) => NEEDS_FULL_RUN.test(path))
    : []
  if (changed.length)
    io.warn(
      `${changed.join(', ')} changed since the full run, and --pull does not install or migrate: run pnpm work verify ${number} again with --keep-data or --fresh-data.`,
    )
  io.log(
    `${dir} is on ${branch} at ${head.slice(0, 7)}, the pushed commit: wrangler reloads the API, and Vite the SPA with --live.`,
  )
  io.log('Without --live the SPA is the built one: only the API code was refreshed.')
}

// One mark per app port (the one check on it), written by the last full verify or run and naming its
// folder, so --pull never takes another folder's server or another ticket's database for its own. It
// lives in the git folder the main and ticket folders share: a mark in each folder could go stale.
export function checkMark(io, port) {
  const common = io.run('git', ['rev-parse', '--path-format=absolute', '--git-common-dir']).trim()
  return join(common, `workampo-check-${port}.json`)
}

function runningCheck(io, port) {
  try {
    return JSON.parse(io.readFile(checkMark(io, port)))
  } catch {
    return null
  }
}
