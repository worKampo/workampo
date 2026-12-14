// `pnpm work review`: what to wait for: the reviewers' check runs, a review asked for and the
// ticket's size.

import { sizeOf } from '../board/ticket-fields.mjs'
import { checkNotice } from '../coderabbit/notice.mjs'
import { ticketFromBranch } from '../github-cli.mjs'
import { CODEQL, CODERABBIT, FINISHED, ghList, isCodeRabbit, LIMITED } from './reviewers.mjs'

// The title of CodeRabbit's check run when its plan's limit stopped the review.
const LIMITED_CHECK = /rate limit|review limit/i
const FAILED = ['failure', 'timed_out', 'cancelled']

// The size label of the ticket of the PR's head branch, in this repo; '?' when there is none or it cannot be read.
export function ticketSize(io, { repository, number }) {
  try {
    const pr = `repos/${repository}/pulls/${number}`
    const headRepo = io.run('gh', ['api', pr, '--jq', '.head.repo.full_name']).trim()
    if (headRepo.toLowerCase() !== repository.toLowerCase()) return '?'
    const branch = io.run('gh', ['api', pr, '--jq', '.head.ref'])
    const ticket = ticketFromBranch(branch.trim())
    if (!ticket) return '?'
    const issue = JSON.parse(
      io.run('gh', ['issue', 'view', String(ticket), '--repo', repository, '--json', 'labels']),
    )
    return sizeOf(issue.labels)
  } catch {
    return '?'
  }
}

// A review the person or the App asked for with "@coderabbitai review" and CodeRabbit has not
// finished: the check of the head may have completed in an earlier round. CodeRabbit answers the
// command by submitting a review and editing its summary, or with a new comment (the older way, or
// a notice). Its answer is a review with a body submitted after the request: an empty one is a
// reply in a thread, which is a review too, and its summary, posted before the request, is not an
// answer. A check run of the head titled "rate limited" and completed after the request is its
// answer too, with or without a comment; so is its check run completed `success` after it, when its
// title is no known notice. Returns the time of the request while CodeRabbit has not answered it,
// else null.
export function isReviewAsked(
  io,
  { repository, number, config, limitedAt, finishedAt, comments: read, reviews },
) {
  const trusted = [config.github.account, `${config.github.agentsApp.name}[bot]`]
  // Oldest first, by id: unlike created_at, it orders comments posted in the same second.
  const comments = read ?? ghList(io, { path: `repos/${repository}/issues/${number}/comments` })
  const asked = comments.findLastIndex(
    (c) => trusted.includes(c.user?.login) && /^@coderabbitai review\b/i.test(c.body ?? ''),
  )
  if (asked < 0) return null
  if (limitedAt && Date.parse(limitedAt) >= Date.parse(comments[asked].created_at ?? ''))
    return null
  // Its check completed `success` at or after the request answers it too (it may only edit its
  // summary), like the rate-limited one.
  if (finishedAt && Date.parse(finishedAt) >= Date.parse(comments[asked].created_at ?? ''))
    return null

  const askedAt = Date.parse(comments[asked].created_at ?? '')
  const submitted = (
    reviews ?? ghList(io, { path: `repos/${repository}/pulls/${number}/reviews` })
  ).some(
    (r) => isCodeRabbit(r) && (r.body ?? '').trim() && Date.parse(r.submitted_at ?? '') >= askedAt,
  )
  if (submitted) return null

  const answered = comments
    .slice(asked + 1)
    .some((c) => isCodeRabbit(c) && (FINISHED.test(c.body ?? '') || LIMITED.test(c.body ?? '')))

  return answered ? null : (comments[asked].created_at ?? null)
}

// The reviewers whose check on the head is not finished. A missing CodeRabbit check counts as
// pending (right after a push it may not exist yet); a missing CodeQL check does not, since not
// every change runs it.
export function reviewChecks(io, { repository, number }) {
  const sha = io
    .run('gh', ['api', `repos/${repository}/pulls/${number}`, '--jq', '.head.sha'])
    .trim()
  const commit = `repos/${repository}/commits/${sha}`
  const runs = ghList(io, { path: `${commit}/check-runs`, jq: '.check_runs[]' })
  const statuses = ghList(io, { path: `${commit}/statuses` })

  const isPending = (name, { isRequired }) => {
    const run = runs.find((r) => r.name === name)
    if (run) return run.status !== 'completed'

    const status = statuses.find((s) => s.context === name)
    if (status) return status.state === 'pending'

    return isRequired
  }
  const pending = [
    isPending(CODERABBIT.name, { isRequired: true }) && CODERABBIT.name,
    isPending(CODEQL.name, { isRequired: false }) && CODEQL.name,
  ].filter(Boolean)

  const run = runs.find((r) => r.name === CODERABBIT.name)
  // Only the title is read, never the summary: it is the reviewer's text.
  const isLimited = LIMITED_CHECK.test(run?.output?.title ?? '')
  const limitedAt = isLimited ? (run.completed_at ?? null) : null
  // The service failed: no review will come from this run (or from its commit status, without one).
  const status = statuses.find((s) => s.context === CODERABBIT.name)
  const isFailed = run
    ? FAILED.includes(run.conclusion)
    : ['failure', 'error'].includes(status?.state)
  const failedAt = isFailed ? ((run ? run.completed_at : status.updated_at) ?? null) : null
  const isFinished = run?.conclusion === 'success' && !checkNotice(run)
  const finishedAt = isFinished ? (run.completed_at ?? null) : null
  const sourceryRun = runs.find((r) => r.name === 'Sourcery review') ?? null

  return {
    sha,
    pending,
    notice: checkNotice(run),
    isLimited,
    limitedAt,
    finishedAt,
    isFailed,
    failedAt,
    sourceryRun,
  }
}
