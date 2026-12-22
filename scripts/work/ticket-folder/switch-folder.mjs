// Note 618: .work/ is git-ignored (plan of 2026-12-19), so a ticket folder keeps what the ticket
// before left there: T#613's PR got T#594's plan, left in the folder once `pnpm work pr` had
// dropped T#594's progress. When the folder changes ticket its temporaries go, and so do the
// .work/pr-<n>.md and .work/passes-<n>.md of every other ticket; what the branch versions stays.
import { join } from 'node:path'
import { isProgressOf, PROGRESS_FILE, tryRun, WORK_FILES } from '../github-cli.mjs'
import { putOnBranch } from './ticket-folder.mjs'

const NAMED = /^(?:pr|passes)-(\d+)\.md$/

export function refHas(io, { branch, file }) {
  return [branch, `origin/${branch}`].some(
    (ref) => tryRun(io, { command: 'git', args: ['cat-file', '-e', `${ref}:${file}`] }) !== null,
  )
}

function workFiles(io, dir) {
  try {
    return io.list(join(dir, '.work'))
  } catch {
    return []
  }
}

/** Puts the folder on the ticket's branch and removes what other tickets left in its .work/. */
export function switchFolder(io, { folder, branch, number, act, dryRun }) {
  const path = join(folder.dir, PROGRESS_FILE)
  // Whose it is is read before the switch, which may bring an older branch's versioned progress.
  const before = io.exists(path) ? io.readFile(path) : null
  putOnBranch(folder, { branch, act })
  if (dryRun) return
  // With no progress (`pnpm work pr` drops it), the branch the folder was on says whose they were.
  const isOther = before === null ? folder.current !== branch : !isProgressOf(before, number)
  const named = workFiles(io, folder.dir)
    .filter((name) => NAMED.test(name) && Number(NAMED.exec(name)[1]) !== number)
    .map((name) => `.work/${name}`)
  for (const file of [...(isOther ? WORK_FILES : []), ...named])
    if (!refHas(io, { branch, file })) io.remove?.(join(folder.dir, file))
}
