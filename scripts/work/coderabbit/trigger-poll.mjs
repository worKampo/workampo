// `pnpm work review`, every poll: what CodeRabbit's Trigger review box says about the request (a
// trusted edit of its comment is one, at its time) and, in the no-customers mode, the App's tick, or
// its one comment when a tick got no reaction.
import { CODERABBIT, isCodeRabbit } from '../review/reviewers.mjs'
import {
  ASKS,
  askByComment,
  bare,
  boxComments,
  hasBody,
  historyLine,
  ms,
  REQUEST,
  readEdits,
  tickBox,
  triggerState,
} from './trigger.mjs'

// A tick CodeRabbit has not reacted to in this time gets the App's comment.
const QUIET_MS = 5 * 60_000

// No reaction to a tick at `edited.at`: 5 minutes or more, nothing from CodeRabbit since (its check
// run started, a review with a body, a comment, an edit of the box) and no trusted comment after.
export function isUnanswered({ state, check, comments, reviews, trusted, now }) {
  const at = ms(state.edited?.at)
  if (!(now - at >= QUIET_MS)) return false
  const since = (time) => ms(time) >= at
  // Logins without "[bot]", like the history's: the App's own fallback comment holds it back too.
  const names = trusted.map(bare)
  const isAskedAgain = (c) => names.includes(bare(c.user?.login)) && ASKS.test(c.body ?? '')

  return !(
    since(check.startedAt) ||
    reviews.some((r) => isCodeRabbit(r) && hasBody(r) && since(r.submitted_at)) ||
    comments.some((c) => (isCodeRabbit(c) || isAskedAgain(c)) && since(c.created_at)) ||
    state.edits.some((e) => e.login === bare(CODERABBIT.login) && since(e.at))
  )
}

// The comments with a request at `at` by `login`, placed by time, as a request comment is read.
function withRequest(comments, { at, login }) {
  const request = { user: { login }, created_at: at, body: REQUEST }
  const after = comments.findIndex((c) => ms(c.created_at) > ms(at))

  return after < 0
    ? [...comments, request]
    : [...comments.slice(0, after), request, ...comments.slice(after)]
}

// `pnpm work review`, every poll: a trusted edit of the box comment is a request at its time; in
// the no-customers mode the App ticks the box when no request was made, or comments once when a
// tick got no reaction. Gives the comments with that request in them. `memo` lives across polls.
export function pollTrigger(io, options) {
  const { repository, number, config, trusted, check, comments, reviews } = options
  const { args = {}, memo = {} } = options
  const boxes = boxComments(comments)
  if (!boxes.length) return comments
  const edits = readEdits(io, boxes)
  if (!edits) {
    if (!memo.isHistorySaid) io.log(historyLine(number))
    memo.isHistorySaid = true
    return comments
  }

  const state = triggerState({ comments, reviews, edits, trusted })
  const app = trusted.find((login) => login.endsWith('[bot]'))
  const isMode = config.work?.noCustomers === true
  const ask = () => askByComment(io, { repository, number })
  const now = io.now()
  let request = state.edited && {
    at: state.edited.at,
    login: trusted.find((login) => bare(login) === state.edited.login),
  }

  if (isMode && !state.isMade && !memo.isTicked) {
    if (args.dryRun) io.log(`Would tick CodeRabbit's Trigger review box on PR #${number}.`)
    else if (tickBox(io, { repository, number, box: boxes.at(-1), ask })) {
      memo.isTicked = true
      request = { at: now.toISOString(), login: app }
    }
  } else if (
    isMode &&
    !memo.isAskedAgain &&
    isUnanswered({ state, check, comments, reviews, trusted, now: now.getTime() })
  ) {
    const tail = `CodeRabbit did not react to its Trigger review box, ticked at ${state.edited.at}, on PR #${number}`
    if (args.dryRun) io.log(`${tail}: would comment ${REQUEST}.`)
    else {
      ask()
      memo.isAskedAgain = true
      io.log(`${tail}: the App asked with ${REQUEST}. Note it in the issue.`)
      request = { at: now.toISOString(), login: app }
    }
  }

  return request ? withRequest(comments, request) : comments
}
