// What `pnpm work pr` knows before the PR exists about CodeRabbit: how many files it would
// review (a PR over the limit is refused) and the cases where it is already known not to review.
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MAX_FILES, reviewableFiles } from '../coderabbit/limit.mjs'
import { latestCommentNotice, limitUntil } from '../coderabbit/notice.mjs'
import { fetchRef } from '../github/push.mjs'
import { tryRun } from '../github-cli.mjs'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url))
const WILL_NOT = 'CodeRabbit will not review this PR'
const WORK_DIR = /^\.work\//

function configText(io) {
  try {
    return io.readFile(join(ROOT, '.coderabbit.yaml'))
  } catch {
    return ''
  }
}

// The files of the branch CodeRabbit would review; `.work/` goes before the PR. Throws over the limit.
export function countReviewable(io, { act, config }) {
  fetchRef({ ref: 'refs/heads/master', config, io, act })
  const changed = io
    .run('git', ['diff', '--name-only', 'origin/master...HEAD'])
    .split(/\r?\n/)
    .filter((file) => file && !WORK_DIR.test(file))
  const files = reviewableFiles(changed, configText(io))
  if (files.length > MAX_FILES)
    throw new Error(
      `${files.length} reviewable files, more than ${MAX_FILES}: split the ticket into tickets whose PRs have at most ${MAX_FILES} (docs/process/cycle.md).`,
    )

  return files
}

// The newest limit notice of CodeRabbit that gives a wait and has not passed: { until, pr } or null.
function activeLimit(io, repository) {
  const raw = tryRun(io, {
    command: 'gh',
    args: ['api', `repos/${repository}/issues/comments?sort=updated&direction=desc&per_page=100`],
  })
  let comments
  try {
    comments = JSON.parse(raw ?? '[]')
  } catch {
    return null
  }
  if (!Array.isArray(comments)) return null
  const waits = comments
    .map((comment) => ({ comment, notice: latestCommentNotice([comment]) }))
    .filter(({ notice }) => notice?.cause === 'limit' && limitUntil(notice))
    .toSorted((a, b) => Date.parse(b.notice.at) - Date.parse(a.notice.at))
  const [newest] = waits
  if (!newest) return null
  const { notice, comment } = newest
  if (Date.parse(notice.at) + notice.minutes * 60_000 <= io.now().getTime()) return null
  const pr = String(comment.issue_url ?? '').match(/\/issues\/(\d+)$/)?.[1]

  return { until: limitUntil(notice), pr }
}

// The warnings printed right after the `gh pr create` line.
export function reviewWarnings(io, { files, config }) {
  const warnings = []
  if (!files.length)
    warnings.push(
      `${WILL_NOT}: no reviewable file, the path_filters of .coderabbit.yaml exclude every changed file; the PR goes on without CodeRabbit.`,
    )
  const limit = activeLimit(io, config.github.repository)
  if (limit)
    warnings.push(
      `${WILL_NOT} yet: its review limit is on until ${limit.until}${limit.pr ? ` (PR #${limit.pr})` : ''}. The person decides: wait until then to comment @coderabbitai review, or go on without CodeRabbit.`,
    )

  return warnings
}
