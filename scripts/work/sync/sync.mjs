// `pnpm work sync` (and the end of `pnpm work close`): brings the main folder's master up to date
// for the product and delivery sessions (ADR-0093). Only a fast-forward of a clean master; anything else is left as it
// is and said: it never merges, resets, stashes or discards (docs/procedures/work.md#close-and-sync).

import { mainFolder } from '../../workspace/workspace.mjs'
import { fetchRef } from '../github/push.mjs'
import { actor } from '../github-cli/github-cli.mjs'

// True once master is on origin/master (or would be, on a dry run); false when it is left as it is.
export function syncMaster(io, { args, config }) {
  const act = actor(args, io)
  const main = mainFolder(io)
  const left = (why) => {
    io.warn(`The main folder ${main} ${why}: master left as it is.`)
    return false
  }

  const branch = io.run('git', ['-C', main, 'branch', '--show-current']).trim()
  if (branch !== 'master')
    return left(`is on ${branch || 'a detached HEAD'}, not master (git switch master there)`)
  if (io.run('git', ['-C', main, 'status', '--porcelain']).trim())
    return left('has uncommitted changes')

  try {
    fetchRef({ ref: 'refs/heads/master', config, io, act })
  } catch (error) {
    // gitWithToken already hides the token in the message.
    return left(`could not fetch master (${error.message})`)
  }

  // A merge overwrites ignored files by default: a local ignored file where master adds one stops it.
  const merge = ['-C', main, 'merge', '--ff-only', '--no-overwrite-ignore', 'origin/master']
  // Read-only, so a dry run says it too.
  try {
    io.run('git', ['-C', main, 'merge-base', '--is-ancestor', 'HEAD', 'origin/master'])
  } catch {
    return left('has commits origin/master does not have (diverged), so it cannot fast-forward')
  }
  act('git', merge)
  if (!args.dryRun) io.log(`The main folder ${main} is on origin/master.`)
  return true
}
