// Which tickets of a deploy are still to judge: the verdict marker, the authors trusted to write
// it, and the step for each ticket.
import { trustedAuthors } from '../../work/github-cli/github-cli.mjs'

const MARKER_PREFIX = '<!-- observation-window:'
export const marker = (sha) => `${MARKER_PREFIX}${sha} -->`

export function observationAuthors(config) {
  // Comments posted by this workflow with the job's token.
  return [...trustedAuthors(config), { login: 'github-actions[bot]', type: 'Bot' }]
}

export const CLEAN_HEADING = '## Observation window clean'

const isClean = (verdict) => verdict.body.startsWith(CLEAN_HEADING)

// 'judge', 'close' (a clean verdict whose close failed: retried) or 'skip'. events: the issue's
// timeline events. A closed ticket is judged once and never closed or reopened. A reopen or a
// verdict needing the person after the clean one makes an open ticket hers, so it is not closed
// again; a reopen before the verdict does not.
export function ticketAction(issue, { comments, sha, authors, events = [] }) {
  const verdicts = comments.filter(
    (c) =>
      (c.body ?? '').includes(MARKER_PREFIX) &&
      authors.some((a) => a.login === c.user?.login && a.type === c.user?.type),
  )
  const verdict = verdicts.find((c) => c.body.includes(marker(sha)))
  if (!verdict) return 'judge'
  if (issue.state !== 'open' || !isClean(verdict)) return 'skip'
  const isLater = (time) => time > verdict.created_at
  if (verdicts.some((c) => isLater(c.created_at) && !isClean(c))) return 'skip'
  if (events.some((e) => e.event === 'reopened' && isLater(e.created_at))) return 'skip'
  return 'close'
}

// 'close', 'comment' or 'skip' for a judged ticket, from { issue, action } read again just before
// acting: the person may have closed or judged it while the signals were read.
export function verdictStep({ issue, action }, isClean) {
  if (action !== 'judge') return 'skip'
  return isClean && issue.state === 'open' ? 'close' : 'comment'
}
