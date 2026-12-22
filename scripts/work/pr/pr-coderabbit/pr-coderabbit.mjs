// What `pnpm work pr` knows before the PR exists about CodeRabbit: how many files it would
// review (a PR over the limit is refused) and the cases where it is already known not to review.
import { fileURLToPath } from 'node:url'
import { MAX_FILES } from '../../coderabbit/_shared/limit.mjs'
import { latestCommentNotice, limitUntil } from '../../coderabbit/_shared/notice.mjs'
import { branchReviewable } from '../../coderabbit/size/size.mjs'
import { fetchRef } from '../../github/push.mjs'
import { tryRun } from '../../github-cli/github-cli.mjs'

const WILL_NOT = 'CodeRabbit will not review this PR'
const PER_PAGE = 100
const MAX_PAGES = 10
const RECENT_MS = 24 * 60 * 60_000
const RECENT_QUERY = `sort=updated&direction=desc&per_page=${PER_PAGE}`
const VERIFIER = fileURLToPath(
  new URL('../../../checks/mechanical-move/mechanical-move.base.mjs', import.meta.url),
)

// A rerun on an open PR keeps it mechanical when it carries the label, or makes it so when nobody
// has reviewed it yet (its labelling failed); a PR with a review stays a normal one.
function mayStayMechanical(io, { config, open }) {
  if (!open) return true
  const pull = `repos/${config.github.repository}/pulls/${open.number}`
  const jq = '[.labels[]?.name] | join(",")'
  const labels = tryRun(io, { command: 'gh', args: ['api', pull, '--jq', jq] })
  if (labels?.trim().split(',').includes('mechanical')) return true
  return (
    tryRun(io, { command: 'gh', args: ['api', `${pull}/reviews`, '--jq', 'length'] })?.trim() ===
    '0'
  )
}

// The files of the branch CodeRabbit would review; `.work/` goes before the PR. Throws over the limit.
// A mechanical move (ADR-0106) has none to review and no limit: an empty list marked `mechanical`.
// `specs`: the living specs this run tags, which its own commit adds to the branch; `open`: the PR
// already open, on a rerun (ADR-0106: a mechanical move has no file limit and no CodeRabbit round,
// only in the no-customers mode and only when the PR's own commit changes no text).
export function countReviewable(io, { act, config, specs = [], open = null }) {
  fetchRef({ ref: 'refs/heads/master', config, io, act })
  const mayBeMechanical =
    config.work?.noCustomers === true &&
    specs.length === 0 &&
    mayStayMechanical(io, { config, open })
  if (mayBeMechanical && tryRun(io, { command: 'node', args: [VERIFIER] }) !== null)
    return Object.assign([], { mechanical: true })
  const files = branchReviewable(io, specs)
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
  if (files.mechanical)
    warnings.push(
      `${WILL_NOT}: the mechanical-move verifier passes (scripts/checks/mechanical-move), so it does not count for the ${MAX_FILES}-file limit and does not wait for CodeRabbit; the verifier and green CI are enough (ADR-0106).`,
    )
  else if (!files.length)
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
