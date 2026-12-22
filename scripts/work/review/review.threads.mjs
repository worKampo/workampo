// `pnpm work review`: the reviewers' unanswered threads and the open CodeQL alerts.
import { sourceryFinding } from '../sourcery/thread.mjs'
import { SEVERITY, titleOf, visibleLines } from './body/body.findings.mjs'
import { ghList, isAuthor } from './review.reviewers.mjs'

// Every open alert of the PR, not only those CodeQL posts as a thread on a diff line; a string
// saying why when they cannot be read.
export function openAlerts(io, { repository, number }) {
  try {
    return ghList(io, {
      path: `repos/${repository}/code-scanning/alerts?ref=refs/pull/${number}/merge&state=open`,
    }).map((a) => {
      const { path, start_line: line } = a.most_recent_instance?.location ?? {}
      const severity = a.rule?.security_severity_level ?? a.rule?.severity ?? '?'
      return `${a.number} ${path ?? '?'}:${line ?? '?'} · ${severity} · ${a.rule?.id ?? '?'}`
    })
  } catch (error) {
    // Only the permission error: a rate limit is a 403 too.
    return /Resource not accessible by integration/i.test(error.message)
      ? "CodeQL alerts not read: the agents' App needs the permission Code scanning alerts: read."
      : 'CodeQL alerts not read: no analysis of this PR yet, or GitHub failed. Check the CodeQL check.'
  }
}

// A thread is answered when its last reply by the project's own identities is the agents App's:
// a later reply by the person reopens it, and anyone can comment on a public repo.
export function unansweredThreads(comments, { reviewers, trusted }) {
  const lastTrustedReply = new Map()
  for (const c of comments.toSorted((a, b) => a.id - b.id))
    if (c.in_reply_to_id && trusted.includes(c.user?.login))
      lastTrustedReply.set(c.in_reply_to_id, c)
  const answered = new Set(
    [...lastTrustedReply].filter(([, c]) => c.user.type === 'Bot').map(([root]) => root),
  )

  return comments
    .filter((c) => !c.in_reply_to_id && !answered.has(c.id))
    .map((c) => ({ comment: c, reviewer: reviewers.find((r) => isAuthor(c, r)) }))
    .filter(({ reviewer }) => reviewer)
    .map(({ comment: c, reviewer }) => {
      const lines = visibleLines(c.body ?? '')
      const own = reviewer.name === 'Sourcery' ? sourceryFinding(lines) : null
      return {
        id: c.id,
        by: reviewer.name,
        where: `${c.path}:${c.line ?? c.original_line ?? '?'}`,
        severity: own?.severity ?? lines.join('\n').match(SEVERITY)?.[1] ?? '?',
        title: own?.title ?? titleOf(lines),
      }
    })
}
