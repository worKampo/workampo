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
const TOO_BIG = /too many files!/i
// Only how it begins: a real review may speak of limits too.
const NOT_MADE = /^\W*(?:sorry\b|your pull request is)[^\n]*(?:limit|too large|unable to review)/i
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
  const isRed = (check) => isEnded(check) && !PASSED.includes(check.conclusion)
  // `e2e` only says that a part of it is red: what failed is in the part, «e2e (web-2-of-5)». One that
  // hangs ends as cancelled when its time is up. Skipped is what no part was asked for.
  // A part starts when its plan has ended: one that started before is of an earlier run.
  const redParts = ({ name }) => {
    const plan = last.find((c) => c.name === `${name} (plan)`)
    const isOld = (c) => c !== plan && c.started_at < plan?.completed_at
    return last
      .filter((c) => c.name.startsWith(`${name} (`) && isRed(c) && c.conclusion !== 'skipped')
      .filter((c) => !isOld(c))
  }
  const failed = required
    .flatMap(({ runs }) => runs)
    .filter(isRed)
    .flatMap((c) => (redParts(c).length ? redParts(c) : [c]))
  const missing = required
    .filter(({ runs }) => !runs.length || !runs.every(isEnded))
    .map(({ name }) => name)
  if (failed.length) return { status: 'red', failed, missing, broken: [] }
  // Those that wait for the rest of their parts with one already red. While its plan runs again, the
  // red ones are of the run before.
  const isPlanned = (name) => last.every((c) => c.name !== `${name} (plan)` || isEnded(c))
  const broken = missing.filter((name) => isPlanned(name) && redParts({ name }).length)
  return { status: missing.length ? 'pending' : 'green', failed, missing, broken }
}

/** What a PR waits for, in words. */
export function waitText({ missing, broken }) {
  const left = missing.filter((name) => !broken.includes(name))
  const parts = [
    broken.length && `ha fallado una parte de ${broken.join(' y ')}, espera a las demás`,
    left.length && `${left.length > 1 ? 'faltan' : 'falta'} ${left.join(', ')}`,
  ]
  return parts.filter(Boolean).join('; ') || 'falta que GitHub la fusione'
}

// A job that was cut before it started has no log.
const jobLog = (gh, id) =>
  gh.jobLog(id).catch((error) => {
    if (error.status !== 404) throw error
    return 'There is no log.'
  })

/** The failures of a commit as text for the agent: a job's log, or a scanner's annotations. */
export async function failureLog({ gh, failed }) {
  const parts = failed.map(async (check) => {
    const text =
      check.name === 'CodeQL'
        ? JSON.stringify([check.output?.summary, await gh.annotations(check.id)], null, 1)
        : await jobLog(gh, check.id)
    // The end says why it failed; the times of each line only fill the context.
    return `## ${check.name} (${check.conclusion})\n\n${text.replace(/^\S+Z /gm, '').slice(-30_000)}`
  })
  return (await Promise.all(parts)).join('\n\n')
}

// Any word beside the usual ones may be a warning: it is for the agent to read.
const saysNothing = (body) =>
  NOTHING.test(body) && !APART.test(body) && !/\p{L}/u.test(unfold(body).replace(NOTHING, ''))

/**
 * { unable, seen, who, text, ids, isClean }: `unable` are the reviewers that say they cannot review
 * it, `seen` is who has said anything and when, and `ids` are of the comments on the code. A review
 * that only says something in its summary is not clean either. Only the reviewers' own words count:
 * anyone can comment on a public PR.
 */
export function externalReview([comments, reviews, reviewComments]) {
  const by = (items) => items.filter((item) => REVIEWERS[item.user?.login])
  const nameOf = (item) => REVIEWERS[item.user.login]
  const isRefusal = ({ body }) => [LIMIT, TOO_BIG, NOT_MADE].some((words) => words.test(body))
  const refusals = [
    ...by(comments).filter(isRefusal),
    ...by(reviews).filter((r) => NOT_MADE.test(r.body)),
  ]
  const unable = refusals.map(nameOf)
  // `updated_at`: CodeRabbit edits its first comment instead of writing another.
  const seen = by([...comments, ...reviews, ...reviewComments]).map((item) => ({
    who: nameOf(item),
    at: item.updated_at ?? item.submitted_at ?? item.created_at,
  }))
  const made = by(reviews).filter((r) => !NOT_MADE.test(r.body))
  const clean = by(comments).filter((c) => CLEAN.test(c.body))
  const done = [...made, ...clean]
  if (!done.length) return { unable, seen, who: null }
  const onCode = by(reviewComments).filter((c) => !c.in_reply_to_id)
  const inline = onCode.map((c) => `### Comment ${c.id} · ${c.path}:${c.line}\n\n${c.body}`)
  const summaries = made.map((r) => r.body).filter(Boolean)
  const apart = clean.map((c) => c.body).filter((body) => APART.test(body))
  return {
    ...{ unable, seen, who: nameOf(done[0]), ids: onCode.map((c) => c.id) },
    text: [...summaries, ...apart, ...inline].join('\n\n'),
    isClean: !onCode.length && !apart.length && summaries.every(saysNothing),
  }
}
