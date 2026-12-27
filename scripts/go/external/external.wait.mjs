// Who is asked for the external review, and how long a PR with its CI green waits for it.
import { MINUTE, say } from '../ticket/ticket.work.mjs'

/** The longest a review is waited for since it was asked, in minutes. This is the only place. */
const LONGEST = 15
/** A reviewer that shows no sign in these minutes has not begun. */
const NO_SIGN = 3
const REQUESTS = { CodeRabbit: '@coderabbitai review', Sourcery: '@sourcery-ai review' }
const LATE = `no ha contestado en ${LONGEST} minutos`

/** Asks for the review. When it was asked is saved, so that a cut does not count again. */
export async function askReview(job, who) {
  const { gh, state } = job
  const at = new Date(job.now()).toISOString()
  const comment = await gh.ask(state.pr, REQUESTS[who])
  // `since` is GitHub's own time, to compare with what is on the PR: this computer's may differ.
  const request = { who, at, since: comment?.created_at ?? at }
  state.asked = [...(state.asked ?? []), request]
  await say(job, {})
}

/** Why a reviewer is not waited for any longer, or undefined while it is. */
function whyNot({ who, since, waited }, { unable, seen }) {
  if (unable.includes(who)) return 'no podía revisarla'
  if (waited >= LONGEST * MINUTE) return LATE
  const hasBegun = seen.some((sign) => sign.who === who && new Date(sign.at) >= new Date(since))
  return waited >= NO_SIGN * MINUTE && !hasBegun ? 'no ha empezado' : undefined
}

/** The reviewer to wait for, or null. Sourcery is asked when CodeRabbit cannot or does not begin. */
export async function waitedFor(job, review) {
  const last = job.state.asked.at(-1)
  // Once given up it stays so, though its review is still read if it comes before the merge.
  last.why ??= whyNot({ ...last, waited: job.now() - new Date(last.at) }, review)
  if (!last.why) return last.who
  if (last.who !== 'CodeRabbit' || last.why === LATE) return null
  await askReview(job, 'Sourcery')
  return 'Sourcery'
}

/** Why a PR was merged with no external review, or null when it had one. */
export function unreviewedText({ external, asked }) {
  const given = asked?.filter(({ why }) => why) ?? []
  if (external || !given.length) return null
  const [first, second] = given
  const why =
    first.why === second?.why
      ? `ninguno de los dos ${first.why.replace(/^no /, '')}`
      : given.map((request) => `${request.who} ${request.why}`).join(' y ')
  return `Sin revisión externa: ${why}`
}
