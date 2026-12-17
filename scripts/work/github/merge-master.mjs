// Ticket 521: with two ticket folders at once, master moves under a branch, and `pnpm work merge`
// refuses a head behind master. `pnpm work pr` merges origin/master into the branch before the
// check and the push, so CI and the review see what will merge: a merge, never a rebase (no force
// push). A conflict aborts the merge, leaves the branch as it was and names the files.
import { fetchRef } from './push.mjs'

const MASTER = 'origin/master'

// `isFetched`: countReviewable already fetched master in this run.
export function mergeMaster(io, { act, config, isFetched }) {
  if (!isFetched) fetchRef({ ref: 'refs/heads/master', config, io, act })
  const behind = Number(io.run('git', ['rev-list', '--count', `HEAD..${MASTER}`]).trim())
  if (!behind) return
  io.log(`The branch is ${behind} commits behind master: merging ${MASTER} into it.`)
  try {
    act('git', ['merge', '--no-edit', MASTER])
  } catch {
    const conflicts = io
      .run('git', ['diff', '--name-only', '--diff-filter=U'])
      .split('\n')
      .filter(Boolean)
    io.run('git', ['merge', '--abort'])
    throw new Error(
      `Merging ${MASTER} into the branch conflicts in: ${conflicts.join(', ') || 'files git did not name'}. The merge was aborted and the branch is as it was: run git merge ${MASTER}, resolve, commit, then pnpm work pr again.`,
    )
  }
}
