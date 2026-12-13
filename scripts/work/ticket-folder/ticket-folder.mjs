// The ticket folders (ADR-0093): linked worktrees reused by every ticket, used as slots. start and
// resume put one on the ticket's branch; the main folder is never switched
// (docs/procedures/work.md#the-ticket-folder).
import { join, resolve } from 'node:path'
import { mainFolder, TICKET_FOLDERS, workspaceFolders } from '../../workspace/workspace.mjs'

/**
 * The ticket folder already on `branch`, { name, dir }, or null. Only git is read: no issue, so a
 * folder already on the ticket's branch is found without reading what the other folders hold.
 */
export function folderOnBranch(io, { branch, config }) {
  const dirs = workspaceFolders({ config, io })
  const name = TICKET_FOLDERS.find((folder) => {
    const dir = dirs[folder]
    if (dir === undefined || !io.exists(dir)) return false
    try {
      return io.run('git', ['-C', dir, 'branch', '--show-current']).trim() === branch
    } catch {
      return false
    }
  })
  return name ? { name, dir: dirs[name] } : null
}

/** The top folder of the worktree the command runs from, or null outside one. */
export function runFolder(io) {
  try {
    return io.run('git', ['rev-parse', '--show-toplevel']).trim() || null
  } catch {
    return null
  }
}

// Refuses before anything changes: git checks out a branch in one worktree only, and switching a
// folder with uncommitted changes would carry them to another ticket. `folder` is the chosen ticket
// folder, { name, dir }.
export function ticketFolderState(io, { branch, folder }) {
  const { name, dir } = folder
  const main = mainFolder(io)
  if (io.run('git', ['-C', main, 'branch', '--show-current']).trim() === branch)
    throw new Error(
      `The main folder is on ${branch}: switch the main folder to master first (git switch master there); the ticket is worked in ${dir}.`,
    )
  if (!io.exists(dir)) return { name, dir, current: null }
  refuseUnlessLinkedWorktree(io, { name, dir, main })
  const current = io.run('git', ['-C', dir, 'branch', '--show-current']).trim()
  if (
    current !== branch &&
    io.run('git', ['-C', dir, 'status', '--porcelain', '--untracked-files=all']).trim()
  )
    throw new Error(
      `The ticket folder ${name} (${dir}) has uncommitted changes on ${current || 'a detached HEAD'}: commit or stash them there first.`,
    )
  return { name, dir, current }
}

/** Two paths name the same folder (Windows paths ignore case, and either slash works). */
export const samePath = (a, b) => {
  const [x, y] = [resolve(a), resolve(b)]
  return process.platform === 'win32' ? x.toLowerCase() === y.toLowerCase() : x === y
}

// A link to the main folder, or a folder of another repo, passes every path check: git says which
// worktree the folder really is. Only a linked worktree of this repo is switched.
function refuseUnlessLinkedWorktree(io, { name, dir, main }) {
  const refuse = () =>
    new Error(
      `The ticket folder ${dir} is not a linked worktree of this repo (it is the main folder, a link to it, another repo or no repo): fix workspace.${name} (docs/procedures/work.md#the-ticket-folder).`,
    )
  let answer
  try {
    answer = io.run('git', [
      '-C',
      dir,
      'rev-parse',
      '--path-format=absolute',
      '--git-common-dir',
      '--git-dir',
    ])
  } catch {
    // A plain folder: git finds no repo there.
    throw refuse()
  }
  const [common, gitDir] = answer.trim().split(/\r?\n/)
  const mainCommon = join(main, '.git')
  if (!common || !gitDir || !samePath(common, mainCommon) || samePath(gitDir, mainCommon))
    throw refuse()
}

// Another branch can need another node_modules, and pnpm 10 asks before purging it: with no TTY it
// aborts. The install also runs when the folder is already on the branch: a failed one is redone.
export function putOnBranch({ dir, current }, { branch, act }) {
  const switches = current !== branch
  if (current === null) {
    // A folder deleted by hand stays registered, and `worktree add` refuses a registered path.
    act('git', ['worktree', 'prune'])
    act('git', ['worktree', 'add', dir, branch])
  } else if (switches) act('git', ['-C', dir, 'switch', branch])
  act('pnpm', ['install', '--config.confirm-modules-purge=false'], { cwd: dir })
  return switches
}

const LOCAL_SETTINGS = ['.claude', 'settings.local.json']

/**
 * A ticket folder gets the main folder's git-ignored `.claude/settings.local.json`, so it never has
 * its own: copied again on every start or resume, a change in the main folder reaches it then.
 */
export function copyLocalSettings(io, { dir, main }) {
  const source = join(main, ...LOCAL_SETTINGS)
  if (!io.exists(source)) return false
  io.writeFile(join(dir, ...LOCAL_SETTINGS), io.readFile(source))
  return true
}

/** copyLocalSettings from the main folder, or with --dry-run only what it would copy. */
export function shareLocalSettings(io, { dir, dryRun }) {
  const main = mainFolder(io)
  if (!dryRun) return copyLocalSettings(io, { dir, main })
  if (io.exists(join(main, ...LOCAL_SETTINGS)))
    io.log(`Would copy ${join(...LOCAL_SETTINGS)} from the main folder to ${dir}.`)
  return false
}
