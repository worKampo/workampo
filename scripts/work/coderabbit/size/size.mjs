// How many files of the branch CodeRabbit would review, against origin/master. `pnpm work pr`
// refuses a PR over MAX_FILES; `pnpm work commit` and `pnpm work progress` show the count while the
// branch is built and warn from WARN_FILES, so the cut falls at the end of a layer, or of a note in
// a direct-path batch, and never in the middle of one (docs/agents/orchestrator.md).
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MAX_FILES, reviewableFiles } from '../_shared/limit.mjs'

export const WARN_FILES = 80
const ROOT = fileURLToPath(new URL('../../../../', import.meta.url))
const WORK_DIR = /^\.work\//

function configText(io) {
  try {
    return io.readFile(join(ROOT, '.coderabbit.yaml'))
  } catch {
    return ''
  }
}

// The branch's files CodeRabbit would review; `.work/` goes before the PR.
// `extra`: files a commit not made yet will change (the specs `pnpm work pr` tags).
export function branchReviewable(io, extra = []) {
  const changed = io
    // NUL-separated, so a path git would quote (non-ASCII, spaces) keeps its real name.
    .run('git', ['diff', '--name-only', '-z', 'origin/master...HEAD'])
    .split('\0')
    .filter((file) => file && !WORK_DIR.test(file))
  return reviewableFiles([...new Set([...changed, ...extra])], configText(io))
}

export function sizeLine(count) {
  const line = `PR size: ${count} reviewable files of ${MAX_FILES}.`
  if (count < WARN_FILES) return line
  return `${line} From ${WARN_FILES} on, cut: finish this layer and open the PR with what is done (pnpm work pr --part); the next part starts after its merge, with pnpm work resume <n>. In a batch, finish this note and open the PR; the other notes go to a new branch (docs/process/cycle.md#direct-path).`
}

// Shown after a commit and a Progress update against origin/master as last fetched; never fails
// the command it follows: without origin/master the size is just not shown.
export function showSize(io) {
  let count
  try {
    count = branchReviewable(io).length
  } catch {
    return
  }
  io.log(sizeLine(count))
}
