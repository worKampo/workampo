// What GitHub says of a PR, as decisions: is CI green, and has the external review arrived.
const REQUIRED = [/^check$/, /^check-pr$/, /^e2e$/, /^CodeQL$/, /^Analyze /]
const PASSED = ['success', 'neutral']
const LIMIT = /review limit reached|rate limit exceeded|review rate limited/i
const CLEAN = /no actionable comments were generated/i
const REVIEWERS = { 'coderabbitai[bot]': 'CodeRabbit', 'sourcery-ai[bot]': 'Sourcery' }

/** { status: 'pending' | 'green' | 'red', failed } of the checks of one commit. */
export function ciVerdict(checks) {
  // A check can run several times on a commit, and the new run cancels the old one.
  const isLast = (c) => !checks.some((other) => other.name === c.name && other.id > c.id)
  const last = checks.filter(isLast)
  const required = REQUIRED.map((name) => last.filter((c) => name.test(c.name)))
  const isEnded = (check) => check.status === 'completed'
  const failed = required.flat().filter((c) => isEnded(c) && !PASSED.includes(c.conclusion))
  if (failed.length) return { status: 'red', failed }
  const isGreen = required.every((some) => some.length && some.every(isEnded))
  return { status: isGreen ? 'green' : 'pending', failed }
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

/** Only the reviewers' own words count: anyone can comment on a public PR. */
export function externalReview([comments, reviews, reviewComments]) {
  const by = (items) => items.filter((item) => REVIEWERS[item.user?.login])
  const isAtLimit = by(comments).some((c) => LIMIT.test(c.body))
  const done = [...by(reviews), ...by(comments).filter((c) => CLEAN.test(c.body))]
  if (!done.length) return { isAtLimit, who: null, text: '' }
  const inline = by(reviewComments).map((c) => `### ${c.path}:${c.line}\n\n${c.body}`)
  const text = [...by(reviews).map((r) => r.body), ...inline].filter(Boolean).join('\n\n')
  return { isAtLimit, who: REVIEWERS[done[0].user.login], text }
}
