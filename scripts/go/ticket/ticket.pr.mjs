// What GitHub says of a PR, as decisions: is CI green, and has the external review arrived.
import { unfold } from './ticket.unfold.mjs'

const REQUIRED = {
  check: /^check$/,
  'check-pr': /^check-pr$/,
  e2e: /^e2e$/,
  CodeQL: /^CodeQL$/,
  Analyze: /^Analyze /,
}
const PASSED = ['success', 'neutral']
const LIMIT = /review limit reached|rate limit exceeded|review rate limited/i
const CLEAN = /no actionable comments were generated/i
// How a review with nothing to say begins, and one that was not made.
const NOTHING =
  /^\W*(?:hey\W+(?:@\S+\W+)?I.ve (?:reviewed your changes and they look great|found no issues)[.!]|actionable comments posted: 0\b)/i
// "Nitpick comments (2)": what a reviewer says apart, folded, and not on the code.
const APART = /comments[^<\n]*\([1-9]\d*\)/i
const NOT_MADE = /too large to review/i
const REVIEWERS = { 'coderabbitai[bot]': 'CodeRabbit', 'sourcery-ai[bot]': 'Sourcery' }

/** { status: 'pending' | 'green' | 'red', failed, missing } of the checks of one commit. */
export function ciVerdict(checks) {
  // A check can run several times on a commit, and the new run cancels the old one.
  const isLast = (c) => !checks.some((other) => other.name === c.name && other.id > c.id)
  const last = checks.filter(isLast)
  const required = Object.entries(REQUIRED).map(([name, pattern]) => ({
    name,
    runs: last.filter((c) => pattern.test(c.name)),
  }))
  const isEnded = (check) => check.status === 'completed'
  // `e2e` only says that a part of it is red: what failed is in the part, «e2e (web-2-of-5)». One that
  // was cut may have no log, and then the check itself is what there is.
  const redParts = ({ name }) =>
    last.filter((c) => c.name.startsWith(`${name} (`) && c.conclusion === 'failure')
  const failed = required
    .flatMap(({ runs }) => runs)
    .filter((c) => isEnded(c) && !PASSED.includes(c.conclusion))
    .flatMap((c) => (redParts(c).length ? redParts(c) : [c]))
  const missing = required
    .filter(({ runs }) => !runs.length || !runs.every(isEnded))
    .map(({ name }) => name)
  if (failed.length) return { status: 'red', failed, missing }
  return { status: missing.length ? 'pending' : 'green', failed, missing }
}

/** The failures of a commit as text for the agent: a job's log, or a scanner's annotations. */
export async function failureLog({ gh, failed }) {
  const parts = failed.map(async (check) => {
    const text =
      check.name === 'CodeQL'
        ? JSON.stringify([check.output?.summary, await gh.annotations(check.id)], null, 1)
        : await gh.jobLog(check.id)
    // The end says why it failed; the times of each line only fill the context.
    return `## ${check.name}\n\n${text.replace(/^\S+Z /gm, '').slice(-30_000)}`
  })
  return (await Promise.all(parts)).join('\n\n')
}

// Any word beside the usual ones may be a warning: it is for the agent to read.
const saysNothing = (body) =>
  NOTHING.test(body) && !APART.test(body) && !/\p{L}/u.test(unfold(body).replace(NOTHING, ''))

/**
 * { isAtLimit, who, text, count, isClean }: `count` is of the comments on the code, and a review that
 * only says something in its summary is not clean either. Only the reviewers' own words count: anyone
 * can comment on a public PR.
 */
export function externalReview([comments, reviews, reviewComments]) {
  const by = (items) => items.filter((item) => REVIEWERS[item.user?.login])
  const isAtLimit = by(comments).some((c) => LIMIT.test(c.body))
  const made = by(reviews).filter((r) => !NOT_MADE.test(r.body))
  const clean = by(comments).filter((c) => CLEAN.test(c.body))
  const done = [...made, ...clean]
  if (!done.length) return { isAtLimit, who: null }
  const onCode = by(reviewComments).filter((c) => !c.in_reply_to_id)
  const inline = onCode.map((c) => `### ${c.path}:${c.line}\n\n${c.body}`)
  const summaries = made.map((r) => r.body).filter(Boolean)
  const apart = clean.map((c) => c.body).filter((body) => APART.test(body))
  return {
    ...{ isAtLimit, who: REVIEWERS[done[0].user.login], count: onCode.length },
    text: [...summaries, ...apart, ...inline].join('\n\n'),
    isClean: !onCode.length && !apart.length && summaries.every(saysNothing),
  }
}
