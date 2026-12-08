// The commit-msg hook: commitlint with the ticket of the branch, so a missing or wrong `Refs: #<n>`
// fails at commit time and not only in check:pr, where fixing it means rewriting history (#198).
import { execFileSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { branchTicket } from '../checks/context/context.mjs'

const CLI = fileURLToPath(new URL('../../node_modules/@commitlint/cli/cli.js', import.meta.url))

// Off a ticket branch (master, renovate/*, a detached HEAD) TICKET stays unset, as before.
export function ticketEnv(branch) {
  const ticket = branchTicket(branch)
  return ticket ? { TICKET: String(ticket) } : {}
}

// symbolic-ref also names a branch with no commits yet; a detached HEAD has no branch.
export function currentBranch(run = execFileSync) {
  try {
    return run('git', ['symbolic-ref', '--short', '-q', 'HEAD'], { encoding: 'utf8' }).trim()
  } catch {
    return ''
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const branch = currentBranch()
  try {
    execFileSync(process.execPath, [CLI, '--edit', process.argv[2]], {
      stdio: 'inherit',
      env: { ...process.env, ...ticketEnv(branch) },
    })
  } catch {
    process.exit(1)
  }
}
