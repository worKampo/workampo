// `pnpm work review`, every poll: what CodeRabbit's Trigger review box says about the request (a
// trusted edit of its comment, the person's tick, is one, at its time) and, in the no-customers
// mode, the machine account's one request when none was made (ticket 500).
import {
  askReview,
  bare,
  boxComments,
  historyLine,
  ms,
  REQUEST,
  readEdits,
  triggerState,
} from '../trigger/trigger.mjs'

// The comments with a request at `at` by `login`, placed by time, as a request comment is read.
function withRequest(comments, { at, login }) {
  const request = { user: { login }, created_at: at, body: REQUEST }
  const after = comments.findIndex((c) => ms(c.created_at) > ms(at))

  return after < 0
    ? [...comments, request]
    : [...comments.slice(0, after), request, ...comments.slice(after)]
}

// Gives the comments with a trusted edit of the box in them as a request at its time, and with the
// machine account's request when this poll made it. `memo` lives across polls. With `isAsking` false
// the machine account asks nothing (the PR is on Sourcery).
export function pollTrigger(io, options) {
  const { repository, number, config, trusted, check, comments, reviews } = options
  const { args = {}, memo = {}, isAsking = true } = options
  const boxes = boxComments(comments)
  const edits = boxes.length ? readEdits(io, boxes) : []
  if (!edits) {
    if (!memo.isHistorySaid) io.log(historyLine(number))
    memo.isHistorySaid = true
    return comments
  }

  const state = triggerState({ comments, reviews, edits, trusted })
  const login = config.github.machineAccount
  let request = state.edited && {
    at: state.edited.at,
    login: trusted.find((name) => bare(name) === state.edited.login),
  }
  if (isAsking && config.work?.noCustomers === true && login) {
    const asking = { repository, number, config, comments, reviews, edits, trusted, check }
    if (askReview(io, { ...asking, args, memo }) === 'asked')
      request = { at: io.now().toISOString(), login }
  }

  return request ? withRequest(comments, request) : comments
}
