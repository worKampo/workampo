// `pnpm work review`: what to wait for: the reviewers' check runs, a review asked for, the notice in
// force, the backup reviewer's state (one poll reads the PR's comments and reviews once) and the
// ticket's size.

import { sizeOf } from '../../board/board.ticket-fields.mjs'
import {
  checkNotice,
  currentNotice,
  latestCommentNotice,
} from '../../coderabbit/_shared/notice.mjs'
import { pollTrigger } from '../../coderabbit/trigger-poll/trigger-poll.mjs'
import { requesters, ticketFromBranch } from '../../github-cli/github-cli.mjs'
import { readBackup } from '../../sourcery/backup/backup.mjs'
import {
  CODEQL,
  CODERABBIT,
  FINISHED,
  ghList,
  isCodeRabbit,
  LIMITED,
} from '../review.reviewers.mjs'
import { mechanicalLabel, mechanicalPoll, runningChecks } from './wait.mechanical.mjs'

// The title of CodeRabbit's check run when its plan's limit stopped the review.
const LIMITED_CHECK = /rate limit|review limit/i
const FAILED = ['failure', 'timed_out', 'cancelled']

// The labels of the ticket of the PR's head branch, in this repo; null when there is none or they
// cannot be read.
export function ticketLabels(io, { repository, number }) {
  try {
    const pr = `repos/${repository}/pulls/${number}`
    const headRepo = io.run('gh', ['api', pr, '--jq', '.head.repo.full_name']).trim()
    if (headRepo.toLowerCase() !== repository.toLowerCase()) return null
    const branch = io.run('gh', ['api', pr, '--jq', '.head.ref'])
    const ticket = ticketFromBranch(branch.trim())
    if (!ticket) return null
    const issue = JSON.parse(
      io.run('gh', ['issue', 'view', String(ticket), '--repo', repository, '--json', 'labels']),
    )
    return issue.labels
  } catch {
    return null
  }
}

// The size label of that ticket; '?' when there is none or it cannot be read.
export function ticketSize(io, { repository, number }) {
  const labels = ticketLabels(io, { repository, number })
  return labels ? sizeOf(labels) : '?'
}

// A review the person, the App or the machine account asked for with "@coderabbitai review" and CodeRabbit has not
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
  const trusted = requesters(config)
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

// The reviewers whose check on the head is not finished; a missing CodeRabbit check is pending (a push
// may not have one yet), a missing CodeQL check is not; a mechanical move waits for CI (ADR-0106).
export function reviewChecks(io, { repository, number }) {
  const pr = `repos/${repository}/pulls/${number}`
  const sha = io.run('gh', ['api', pr, '--jq', '.head.sha']).trim()
  const labelledAt = mechanicalLabel(io, { repository, number })
  const isMechanical = labelledAt !== null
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
    !isMechanical && isPending(CODERABBIT.name, { isRequired: true }) && CODERABBIT.name,
    isPending(CODEQL.name, { isRequired: false }) && CODEQL.name,
    ...(isMechanical ? runningChecks(runs, { labelledAt }) : []),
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
    isMechanical,
    notice: checkNotice(run),
    isLimited,
    limitedAt,
    finishedAt,
    isFailed,
    failedAt,
    sourceryRun,
  }
}

// A notice still tells why the latest push was not reviewed: always a limit; too many files unless
// a review came after it (a check run's notice with no time is the head's, so still in force).
function isInForce(notice, reviews) {
  if (notice.cause === 'limit' || !reviews.length) return true
  if (notice.cause !== 'files') return false
  const lastReview = Math.max(...reviews.map((r) => Date.parse(r.submitted_at ?? '') || 0))

  return !notice.at || Date.parse(notice.at) > lastReview
}

// Why CodeRabbit did not review, from the newer of its notice comment and its check run's title
// (docs/process/cycle.md): a limit is also named when it has reviewed before, and too many files
// when the notice came after its last review; no other cause is once CodeRabbit has reviewed.
function noticeInForce({ check, comments, reviews, backup }) {
  const found = currentNotice(latestCommentNotice(comments), check.notice)
  if (!found) return null
  const at = Date.parse(found.at ?? '')
  // Its check finished after the notice: CodeRabbit answered a later request, the notice is over.
  const isAnswered = Date.parse(check.finishedAt ?? '') > at
  // "Manual review required" says CodeRabbit was not asked: not so once a request went unanswered;
  // an unknown notice older than that request answered an earlier one, not this one.
  const isBefore = at < Date.parse(backup.askedAt ?? '')
  const isStale =
    Boolean(backup.down) && (found.cause === 'manual' || (found.cause === 'unknown' && isBefore))

  return !isAnswered && !isStale && isInForce(found, reviews) ? found : null
}

// One poll: the head's checks, then the PR's comments and reviews read once, so every decision of
// the poll sees the same request; a trusted edit of CodeRabbit's box, or the machine account's
// request of this poll, is in those comments as a request at its time.
export function poll(io, options) {
  const { repository, number, config, trusted } = options
  const check = reviewChecks(io, { repository, number })
  const reviews = ghList(io, { path: `repos/${repository}/pulls/${number}/reviews` })
  const codeRabbit = reviews.filter(isCodeRabbit)
  // A mechanical move never asks CodeRabbit nor reads its notices or the backup reviewer; a review
  // the PR already has is still reported.
  if (check.isMechanical) return mechanicalPoll(check, codeRabbit)
  const read = ghList(io, { path: `repos/${repository}/issues/${number}/comments` })
  const askers = requesters(config)
  const comments = pollTrigger(io, { ...options, trusted: askers, check, comments: read, reviews })
  const seen = { repository, number, comments, reviews }
  const { limitedAt, finishedAt } = check
  const asked = isReviewAsked(io, { ...seen, config, limitedAt, finishedAt })
  const backup = readBackup(io, { ...seen, trusted, askers, check, askedAt: asked })
  const notice = noticeInForce({ check, comments: read, reviews: codeRabbit, backup })

  return { check, asked, backup, notice, reviews: codeRabbit }
}
