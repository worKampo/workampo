// `pnpm work verify <n>`: the person's local check of a ticket (docs/procedures/work.md#verify).
// `pnpm work run`: the same check on the folder it is launched from, as it is (docs/procedures/work.md#run).
import { resolve } from 'node:path'
import { workspaceFolder } from '../../workspace/workspace.mjs'
import * as work from '../github-cli.mjs'
import { checkFolder, checkPushed, pull } from './folder-checks.mjs'
import { refuseToServe, serve } from './serve.mjs'
import { printList } from './verification-list.mjs'

export const VERIFY_HELP = `  verify <n> --fresh-data | --keep-data [--live] [--open] [--dry-run]
                          The ticket's pushed commit in the ticket folder, its database, the app
                          on port 8787 and the verification list; prints the app's URL. --fresh-data
                          starts a new seeded database; --keep-data keeps the previous one and applies
                          only new migrations; --live adds Vite's dev server with HMR; --open opens
                          the app's URL in the browser
  verify <n> --pull       Check that a running check serves the code pushed on the branch`

export const RUN_HELP = `  run --fresh-data | --keep-data [--live] [--open] [--dry-run]
                          The same check as verify on the folder it is launched from, as it is, with
                          no ticket: the ticket folder at any commit, or the main folder's master;
                          uncommitted changes included (it warns). Each folder has its database`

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

export async function verify(io, { args, config }) {
  checkVerifyArgs(args)
  const [number] = args.numbers
  const branch = work.readBranches(io).get(number)?.branch
  if (!branch) throw new Error(`#${number} has no branch yet: pnpm work start ${number}`)
  // The `ticket` folder, where the ticket is worked (ADR-0081): never created, switched or reset here.
  const dir = workspaceFolder('ticket', { config, io })
  if (args.pull) return pull({ number, branch, dir, io, work })

  checkFolder({ number, branch, dir, io })
  const again = `pnpm work verify ${number}`
  await refuseToServe(io, { args, dir, again })
  const commit = checkPushed({ branch, dir, io, work, dryRun: args.dryRun })
  await serve(io, { args, dir, commit, again, mark: { number, branch, commit } })
  printList(io, { number, branch, config })
}

// No ticket: the folder it is launched from, as it is (the ticket folder, or the main folder's
// master), at any commit, on a branch or none, with uncommitted changes. Each folder has its database.
export async function run(io, { args }) {
  checkVerifyArgs({ ...args, command: 'run' })
  const dir = resolve(io.run('git', ['rev-parse', '--show-toplevel']).trim())
  const again = 'pnpm work run'
  await refuseToServe(io, { args, dir, again })
  const commit = io.run('git', ['-C', dir, 'rev-parse', 'HEAD']).trim()
  const branch = io.run('git', ['-C', dir, 'branch', '--show-current']).trim()
  const dirty = io.run('git', ['-C', dir, 'status', '--porcelain', '--untracked-files=all']).trim()
  const serves = `${dir} at ${commit.slice(0, 7)} on ${branch || 'no branch'}`
  if (dirty) io.warn(`${serves} has uncommitted changes: they are served too.`)
  await serve(io, { args, dir, again, mark: { branch, commit } })
  io.log(`Serving ${serves}${dirty ? ', with uncommitted changes' : ''}.`)
}
