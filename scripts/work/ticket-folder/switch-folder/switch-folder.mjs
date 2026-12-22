// Note 618: .work/ is git-ignored (plan of 2026-12-19), so a ticket folder keeps what the ticket
// before left there: T#613's PR got T#594's plan, left in the folder once `pnpm work pr` had
// dropped T#594's progress. When the folder changes ticket its temporaries go, and so do the
// .work/pr-<n>.md, .work/passes-<n>.md and .work/screens-<n>/ of every other ticket; what the branch
// versions stays.
import { join } from 'node:path'
import { isProgressOf, PROGRESS_FILE, tryRun, WORK_FILES } from '../../github-cli/github-cli.mjs'
import { putOnBranch } from '../ticket-folder.mjs'

const NAMED = /^(?:pr-(\d+)\.md|passes-(\d+)\.md|screens-(\d+))$/

export function refHas(io, { branch, file }) {
  return [branch, `origin/${branch}`].some(
    (ref) => tryRun(io, { command: 'git', args: ['cat-file', '-e', `${ref}:${file}`] }) !== null,
  )
}

// readdirSync gives the names in .work/; a screens-<n> folder is removed whole.
function workFiles(io, dir) {
  try {
    return [...new Set(io.list(join(dir, '.work')).map((name) => name.split(/[\\/]/)[0]))]
  } catch {
    return []
  }
}

/**
 * Removes what other tickets left in the folder's .work/, then puts it on the ticket's branch: the
 * removal goes first, so a run stopped halfway is done again by the next one, still on the old branch.
 */
export function switchFolder(io, { folder, branch, number, act, dryRun }) {
  const path = join(folder.dir, PROGRESS_FILE)
  const before = io.exists(path) ? io.readFile(path) : null
  // With no progress (`pnpm work pr` drops it), the branch the folder is on says whose they are.
  const isOther = before === null ? folder.current !== branch : !isProgressOf(before, number)
  const named = workFiles(io, folder.dir)
    .filter((name) => {
      const match = NAMED.exec(name)
      return match && Number(match.slice(1).find(Boolean)) !== number
    })
    .map((name) => `.work/${name}`)
  // A file a branch versions (a branch older than the plan of 2026-12-19) is left to the switch.
  const versioned = (file) =>
    [branch, folder.current].some((ref) => ref && refHas(io, { branch: ref, file }))
  if (!dryRun)
    for (const file of [...(isOther ? WORK_FILES : []), ...named])
      if (!versioned(file)) io.remove?.(join(folder.dir, file))
  putOnBranch(folder, { branch, act })
}
