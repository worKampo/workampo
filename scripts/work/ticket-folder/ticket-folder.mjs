// The `ticket` folder (ADR-0081): one linked worktree reused by every ticket. start and resume put it
// on the ticket's branch; the main folder is never switched (docs/procedures/work.md#the-ticket-folder).
import { mainFolder, workspaceFolder } from '../../workspace/workspace.mjs'

// Refuses before anything changes: git checks out a branch in one worktree only, and switching a
// folder with uncommitted changes would carry them to another ticket.
export function ticketFolderState(io, { branch, config }) {
  const dir = workspaceFolder('ticket', { config, io })
  const main = mainFolder(io)
  if (io.run('git', ['-C', main, 'branch', '--show-current']).trim() === branch)
    throw new Error(
      `The main folder is on ${branch}: switch the main folder to master first (git switch master there); the ticket is worked in ${dir}.`,
    )
  if (!io.exists(dir)) return { dir, current: null }
  const current = io.run('git', ['-C', dir, 'branch', '--show-current']).trim()
  if (
    current !== branch &&
    io.run('git', ['-C', dir, 'status', '--porcelain', '--untracked-files=all']).trim()
  )
    throw new Error(
      `The ticket folder ${dir} has uncommitted changes on ${current || 'a detached HEAD'}: commit or stash them there first.`,
    )
  return { dir, current }
}

// Another branch can need another node_modules, and pnpm 10 asks before purging it: with no TTY it aborts.
export function putOnBranch({ dir, current }, { branch, act }) {
  if (current === branch) return false
  if (current === null) {
    // A folder deleted by hand stays registered, and `worktree add` refuses a registered path.
    act('git', ['worktree', 'prune'])
    act('git', ['worktree', 'add', dir, branch])
  } else act('git', ['-C', dir, 'switch', branch])
  act('pnpm', ['install', '--config.confirm-modules-purge=false'], { cwd: dir, isVisible: true })
  return true
}
