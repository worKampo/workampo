// `pnpm work review`: the notice of CodeRabbit that still tells why the latest push has no review.
import { currentNotice, latestCommentNotice } from '../../coderabbit/_shared/notice.mjs'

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
export function noticeInForce({ check, comments, reviews, backup }) {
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

  // With the PR on Sourcery, "the review has not been asked yet" is not a step for the person.
  const isUnasked = backup.isSourceryFirst && found.cause === 'manual'

  return !isAnswered && !isStale && !isUnasked && isInForce(found, reviews) ? found : null
}
