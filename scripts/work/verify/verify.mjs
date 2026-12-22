// `pnpm work verify <n>`: the person's local check of a ticket (docs/procedures/work.md#verify).
// `pnpm work run`: the same check on the folder it is launched from, as it is (docs/procedures/work.md#run).
import { resolve } from 'node:path'
import { TICKET_FOLDERS, workspaceFolders } from '../../workspace/workspace.mjs'
import * as work from '../github-cli/github-cli.mjs'
import { samePath } from '../ticket-folder/ticket-folder.mjs'
import { refuseToServe, serve } from './serve/serve.mjs'
import { portsOf } from './verify.addresses.mjs'
import { checkFolder, checkPushed, pull } from './verify.folder-checks.mjs'
import { printList } from './verify.verification-list.mjs'

export const VERIFY_HELP = `  verify <n> --fresh-data | --keep-data [--live] [--open] [--dry-run]
                          The ticket's pushed commit in the ticket folder that is on its branch, its
                          database, the app on its folder's port (8787 in ticket, 8788 in ticket2)
                          and the verification list; prints the app's URL. --fresh-data
                          starts a new seeded database; --keep-data keeps the previous one and applies
                          only new migrations; --live adds Vite's dev server with HMR; --open opens
                          the app's URL in the browser
  verify <n> --pull       Check that a running check serves the code pushed on the branch`

export const RUN_HELP = `  run --fresh-data | --keep-data [--live] [--open] [--dry-run]
                          The same check as verify on the folder it is launched from, as it is, with
                          no ticket: a ticket folder at any commit, or the main folder's master;
                          uncommitted changes included (it warns). Each folder has its database
                          and its ports`

// Called by parseArgs, so a missing database choice fails before anything runs.
export function checkVerifyArgs({ command = 'verify', freshData, keepData, pull }) {
  if (pull) {
    if (freshData || keepData)
      throw new Error('--pull keeps the running database: it takes no --fresh-data or --keep-data.')
    return
  }
  if (freshData && keepData)
    throw new Error(`${command} takes --fresh-data or --keep-data, not both.`)
  if (!(freshData || keepData))
    throw new Error(
      `${command} needs --fresh-data (a new seeded database) or --keep-data (the previous one, with only new migrations applied).`,
    )
}

// The ticket folders are slots: the slot is the folder's place in order, and it fixes the ports. A branch
// is checked out in one folder only, so the order of the search does not matter.
function folderOnBranch(io, { branch, number, config }) {
  const dirs = workspaceFolders({ config, io })
  const present = TICKET_FOLDERS.flatMap((name, slot) =>
    dirs[name] !== undefined && io.exists(dirs[name]) ? [{ dir: dirs[name], slot }] : [],
  )
  const branchOf = (dir) => io.run('git', ['-C', dir, 'branch', '--show-current']).trim()
  const found = present.findLast(({ dir }) => branchOf(dir) === branch)
  if (found) return found
  if (!present.length)
    throw new Error(
      `No ticket folder at ${dirs.ticket}: pnpm work start ${number} creates it on the branch.`,
    )
  const where = present.map(({ dir }) => `${dir} on ${branchOf(dir) || 'a detached HEAD'}`)
  throw new Error(
    `No ticket folder is on ${branch} (${where.join(', ')}): pnpm work resume ${number} puts one there.`,
  )
}

export async function verify(io, { args, config }) {
  checkVerifyArgs(args)
  const [number] = args.numbers
  const branch = work.readBranches(io).get(number)?.branch
  if (!branch) throw new Error(`#${number} has no branch yet: pnpm work start ${number}`)
  // The ticket folder that is on the ticket's branch (ADR-0093): never created, switched or reset here.
  const { dir, slot } = folderOnBranch(io, { branch, number, config })
  const ports = portsOf(slot)
  if (args.pull) return pull({ number, branch, dir, io, work, ports, config })

  checkFolder({ number, branch, dir, io })
  const again = `pnpm work verify ${number}`
  await refuseToServe(io, { args, dir, again, ports })
  const commit = checkPushed({ branch, dir, io, work, config, dryRun: args.dryRun })
  await serve(io, { args, dir, commit, again, mark: { number, branch, commit }, ports })
  printList(io, { number, branch, config })
}

/** The folder it is launched from and its ports: the main folder takes the first slot's. */
export function currentFolder(io, config) {
  const dir = resolve(io.run('git', ['rev-parse', '--show-toplevel']).trim())
  const dirs = workspaceFolders({ config, io })
  const slot = Math.max(
    0,
    TICKET_FOLDERS.findIndex((name) => dirs[name] !== undefined && samePath(dirs[name], dir)),
  )
  return { dir, ports: portsOf(slot) }
}

// No ticket: the folder it is launched from, as it is (the ticket folder, or the main folder's
// master), at any commit, on a branch or none, with uncommitted changes. Each folder has its database.
export async function run(io, { args, config }) {
  checkVerifyArgs({ ...args, command: 'run' })
  const { dir, ports } = currentFolder(io, config)
  const again = 'pnpm work run'
  await refuseToServe(io, { args, dir, again, ports })
  const commit = io.run('git', ['-C', dir, 'rev-parse', 'HEAD']).trim()
  const branch = io.run('git', ['-C', dir, 'branch', '--show-current']).trim()
  const dirty = io.run('git', ['-C', dir, 'status', '--porcelain', '--untracked-files=all']).trim()
  const serves = `${dir} at ${commit.slice(0, 7)} on ${branch || 'no branch'}`
  if (dirty) io.warn(`${serves} has uncommitted changes: they are served too.`)
  await serve(io, { args, dir, again, mark: { branch, commit }, ports })
  io.log(`Serving ${serves}${dirty ? ', with uncommitted changes' : ''}.`)
}
