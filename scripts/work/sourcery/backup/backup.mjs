// `pnpm work review`: the backup reviewer. Sourcery steps in when CodeRabbit is down (it has not
// answered a review asked 30 minutes ago, or its check failed) or has reached its plan's limit,
// with one round per PR. What is read here is GitHub's data, never Sourcery's text.
import { ghList, isCodeRabbit, isSourcery } from '../../review/review.reviewers.mjs'

const WAIT_MS = 30 * 60_000
// Sourcery skips a PR whose diff is longer (its comment "larger than the review limit of 150,000
// diff characters", ticket 469).
export const SOURCERY_MAX_CHARS = 150_000
const TOO_LARGE = /larger than the review limit of [\d,.]+ diff characters/i
const LABEL = 'sourcery-review'
const ASKS = /^@sourcery(?:-ai|ai) review\b/i
const CODERABBIT_ASKS = /^@coderabbitai review\b/i
const ms = (time) => Date.parse(time ?? '')
const hasBody = (review) => (review.body ?? '').trim() !== ''

const cannotReview = (sourcery) =>
  sourcery.skipped !== null ||
  sourcery.failed !== null ||
  (sourcery.isTooLarge && !sourcery.reviewed)

// The label sends the PR to Sourcery: CodeRabbit is neither asked nor waited for until
// Sourcery says it cannot review. Sourcery removes the label once it has reviewed, so its review
// keeps the PR there too.
export const isSourceryFirst = ({ labels, sourcery }) =>
  (labels.includes(LABEL) || sourcery.hasReview) && !cannotReview(sourcery)

export const readLabels = (io, { repository, number }) =>
  ghList(io, { path: `repos/${repository}/issues/${number}/labels` }).map((label) => label.name)

// When the label was last added: what Sourcery said before (a check already on the head) does not
// answer it. Null without the label. A failed read throws: with no time, an old answer of
// Sourcery's would count for this one.
export function labelledTime(io, { repository, number, labels }) {
  if (!labels.includes(LABEL)) return null
  const events = ghList(io, { path: `repos/${repository}/issues/${number}/events` })
  const added = events.findLast((e) => e.event === 'labeled' && e.label?.name === LABEL)

  return added?.created_at ?? null
}

// Whether Sourcery was asked (the label, or a trusted comment newer than its last review with a
// body), answered (a review with a body, or its check completed `success`), skipped or failed. Its
// one round does not depend on CodeRabbit's request: only the label and a trusted comment asking it
// move its clock, and what came before them does not answer it.
export function sourceryState({ comments, reviews, labels, labelledAt, run, trusted }) {
  const own = reviews.filter((r) => isSourcery(r) && hasBody(r))
  const lastReview = Math.max(0, ...own.map((r) => ms(r.submitted_at) || 0))
  const comment = comments.findLast(
    (c) => trusted.includes(c.user?.login) && ASKS.test(c.body ?? ''),
  )
  const commentAt = comment ? ms(comment.created_at) : null
  const times = [commentAt, labelledAt ? ms(labelledAt) : null].filter((time) => time != null)
  const since = times.length ? Math.max(...times) : null
  const after = (time) => since == null || ms(time) >= since

  const isDone = run?.status === 'completed' && (since == null || after(run.completed_at))
  const reviewed =
    own.some((r) => after(r.submitted_at)) || (isDone && run.conclusion === 'success')
  const ended = !reviewed && isDone
  const skipped = ended && run.conclusion === 'skipped'
  const asked = labels.includes(LABEL) || (commentAt !== null && commentAt > lastReview)

  // Its reason for a skip is read only to tell it in our own words.
  const isTooLarge = comments.some(
    (c) => isSourcery(c) && TOO_LARGE.test(c.body ?? '') && after(c.created_at),
  )

  return {
    asked,
    reviewed,
    hasReview: own.length > 0,
    skipped: skipped ? (run.output?.title ?? '') : null,
    isTooLarge,
    failed: ended && !skipped ? run.conclusion : null,
    pending: asked && !reviewed && !isDone && !isTooLarge,
  }
}

// Why CodeRabbit counts as down: its check failed after the latest request (a failure before it is
// what the request asks again) with no review after it, or it has not answered a request older than
// 30 minutes; null otherwise.
export function codeRabbitDown({ now, askedAt, isFailed, failedAt, requestedAt, reviews }) {
  const reviewed = reviews.some(
    (r) =>
      isCodeRabbit(r) && hasBody(r) && (requestedAt == null || ms(r.submitted_at) >= requestedAt),
  )
  const isAfter = requestedAt == null || !(ms(failedAt) < requestedAt)
  if (isFailed && isAfter && !reviewed) return 'failed'
  if (askedAt && now - ms(askedAt) >= WAIT_MS) return 'overdue'

  return null
}

// Reads what the decision needs once per poll, after the check runs; the comments and reviews of
// that poll when the caller has read them. `askers` (default `trusted`) are those whose comment
// asks CodeRabbit's review, the machine account among them; `trusted` decides for Sourcery.
export function readBackup(io, options) {
  const { repository, number, trusted, askers = trusted, check, askedAt } = options
  const { comments: read, reviews: readReviews } = options
  const comments = read ?? ghList(io, { path: `repos/${repository}/issues/${number}/comments` })
  const labels = options.labels ?? readLabels(io, { repository, number })
  const reviews = readReviews ?? ghList(io, { path: `repos/${repository}/pulls/${number}/reviews` })
  const request = comments.findLast(
    (c) => askers.includes(c.user?.login) && CODERABBIT_ASKS.test(c.body ?? ''),
  )
  const requestedAt = request ? ms(request.created_at) : null
  const sourcery = sourceryState({
    comments,
    reviews,
    labels,
    labelledAt: options.labelledAt ?? labelledTime(io, { repository, number, labels }),
    run: check.sourceryRun,
    trusted,
  })
  const down = codeRabbitDown({
    now: io.now().getTime(),
    askedAt,
    isFailed: check.isFailed,
    failedAt: check.failedAt,
    requestedAt,
    reviews,
  })

  return { down, askedAt, sourcery, isSourceryFirst: isSourceryFirst({ labels, sourcery }) }
}
