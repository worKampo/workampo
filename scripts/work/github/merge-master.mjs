// Ticket 521: with two ticket folders at once, master moves under a branch, and `pnpm work merge`
// refuses a head behind master. `pnpm work pr` merges origin/master into the branch before the
// check and the push, so CI and the review see what will merge: a merge, never a rebase (no force
// push). A merge git started and could not finish is aborted, so the branch stays as it was.
import { fetchRef } from './push.mjs'

const MASTER = 'origin/master'

// `isFetched`: countReviewable already fetched master in this run. True when it merged.
export function mergeMaster(io, { act, config, isFetched }) {
  if (!isFetched) fetchRef({ ref: 'refs/heads/master', config, io, act })
  const behind = Number(io.run('git', ['rev-list', '--count', `HEAD..${MASTER}`]).trim())
  if (!behind) return false
  io.log(
    `The branch is ${behind} ${behind === 1 ? 'commit' : 'commits'} behind master: merging ${MASTER} into it.`,
  )
  try {
    // A merge overwrites ignored files by default: a local ignored file where master adds one stops it.
    act('git', ['merge', '--no-edit', '--no-overwrite-ignore', MASTER])
  } catch (error) {
    throw new Error(failure(io, error))
  }
  return true
}

// MERGE_HEAD says git started the merge (conflicts, or a hook refused its commit): abort it. Without
// it git refused before starting (an untracked or ignored file in the way…): its message says why.
function failure(io, error) {
  if (!isMerging(io)) return `git merge ${MASTER} failed, the branch is as it was: ${error.message}`
  const conflicts = io
    .run('git', ['diff', '--name-only', '--diff-filter=U'])
    .split('\n')
    .filter(Boolean)
  io.run('git', ['merge', '--abort'])
  const what = conflicts.length
    ? `conflicts in: ${conflicts.join(', ')}`
    : `did not finish: ${error.message}`
  return `Merging ${MASTER} into the branch ${what}. The merge was aborted and the branch is as it was: run git merge ${MASTER}, resolve, commit, then pnpm work pr again.`
}

function isMerging(io) {
  try {
    io.run('git', ['rev-parse', '-q', '--verify', 'MERGE_HEAD'])
    return true
  } catch {
    return false
  }
}
