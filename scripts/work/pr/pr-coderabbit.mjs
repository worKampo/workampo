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
const PER_PAGE = 100
const MAX_PAGES = 10
const RECENT_MS = 24 * 60 * 60_000
const RECENT_QUERY = `sort=updated&direction=desc&per_page=${PER_PAGE}`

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
    // NUL-separated, so a path git would quote (non-ASCII, spaces) keeps its real name.
    .run('git', ['diff', '--name-only', '-z', 'origin/master...HEAD'])
    .split('\0')
    .filter((file) => file && !WORK_DIR.test(file))
  const files = reviewableFiles(changed, configText(io))
  if (files.length > MAX_FILES)
    throw new Error(
      `${files.length} reviewable files, more than ${MAX_FILES}: deliver the ticket in several PRs (pnpm work pr --part), each with at most ${MAX_FILES} reviewable files (docs/process/cycle.md).`,
    )

  return files
}

// The repo's comments updated in the last day, newest first, page by page: a review limit's wait is
// minutes or hours, so a notice still in force is among them. Null when GitHub cannot be read.
function recentComments(io, repository) {
  const since = new Date(io.now().getTime() - RECENT_MS).toISOString().replace(/\.\d+Z$/, 'Z')
  const comments = []
  for (let page = 1; page <= MAX_PAGES; page++) {
    const raw = tryRun(io, {
      command: 'gh',
      args: [
        'api',
        `repos/${repository}/issues/comments?${RECENT_QUERY}&since=${since}&page=${page}`,
      ],
    })
    let batch
    try {
      batch = JSON.parse(raw ?? '')
    } catch {
      return null
    }
    if (!Array.isArray(batch)) return null
    comments.push(...batch)
    if (batch.length < PER_PAGE) break
  }

  return comments
}

// The newest limit notice of CodeRabbit that gives a wait and has not passed: { until, pr } or null.
function activeLimit(io, repository) {
  const comments = recentComments(io, repository)
  if (!comments) return null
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
      `${WILL_NOT} yet: its review limit is on until ${limit.until}${limit.pr ? ` (PR #${limit.pr})` : ''}. The person decides: wait until then to tick the Trigger review box in CodeRabbit's comment, or go on without CodeRabbit.`,
    )

  return warnings
}
