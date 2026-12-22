// Asking CodeRabbit's review. CodeRabbit ignores a bot's request, its tick of the "Trigger review"
// box as much as its comment (ticket 500): in the no-customers mode the machine account, a user,
// comments "@coderabbitai review" on the PR it opened. A request was already made when a trusted
// author commented it, CodeRabbit submitted a review with a body, the box is ticked, or a trusted
// editor edited the box's comment (its edit history: the person's tick). Only the box's line of
// CodeRabbit's text is read, never changed.
import { askAsMachine, machineAccount, REQUEST } from '../../pr/machine-account/machine-account.mjs'
import { CODERABBIT, ghList, isCodeRabbit } from '../../review/review.reviewers.mjs'
import { latestCommentNotice } from '../_shared/notice.mjs'

// While CodeRabbit's limit is in force its comment has no box: the person's request is a comment.
const NO_BOX = ` (with no box, while CodeRabbit's limit is in force, the person comments ${REQUEST} on it once the limit lifts)`

const BOX =
  /^(\s*(?:>\s*)?- \[)([ xX])(\] <!--\s*\{\s*"checkboxId"\s*:\s*"[^"]+"\s*\}\s*--> Trigger review\s*)$/

export { REQUEST }
export const ASKS = /^@coderabbitai review\b/i
const HISTORY =
  'query($id: ID!) { node(id: $id) { ... on IssueComment { userContentEdits(first: 100) { nodes { editedAt editor { login } } } } } }'
export const ms = (time) => Date.parse(time ?? '')
// GraphQL gives a bot's login without "[bot]": logins are compared without it.
export const bare = (login) => (login ?? '').replace(/\[bot\]$/, '')
export const hasBody = (item) => (item.body ?? '').trim() !== ''

// The box's line in a comment's body and whether it is ticked; null without a box.
export function findBox(body) {
  const lines = (body ?? '').split('\n')
  const at = lines.findIndex((line) => BOX.test(line))

  return at < 0 ? null : { at, isTicked: lines[at].match(BOX)[2] !== ' ' }
}

// CodeRabbit's comments holding a box, ticked or not, oldest first.
export const boxComments = (comments) => comments.filter((c) => isCodeRabbit(c) && findBox(c.body))

export const isRequest = (comment, trusted) =>
  trusted.includes(comment.user?.login) && ASKS.test(comment.body ?? '')

// The edits of a comment as GraphQL gives them (newest first), logins without "[bot]".
export function parseEdits(output) {
  const nodes = JSON.parse(output).data?.node?.userContentEdits?.nodes ?? []

  return nodes.map((node) => ({ at: node.editedAt, login: bare(node.editor?.login) }))
}

// The state of the request from what was read: the box comments, every edit of them and the newest
// trusted one, and whether a request was already made.
export function triggerState({ comments, reviews, edits, trusted }) {
  const boxes = boxComments(comments)
  const names = trusted.map(bare)
  const sorted = [...edits].sort((a, b) => ms(b.at) - ms(a.at))
  const edited = sorted.find((e) => names.includes(e.login)) ?? null
  const isMade =
    comments.some((c) => isRequest(c, trusted)) ||
    reviews.some((r) => isCodeRabbit(r) && hasBody(r)) ||
    boxes.some((c) => findBox(c.body).isTicked) ||
    edited !== null

  return { boxes, edits: sorted, edited, isMade }
}

// Reads the history of every box comment; null when one cannot be read (a second request would
// cost a review, so nothing is asked then).
export function readEdits(io, boxes) {
  try {
    return boxes.flatMap((c) =>
      parseEdits(
        io.run('gh', ['api', 'graphql', '-f', `query=${HISTORY}`, '-f', `id=${c.node_id}`]),
      ),
    )
  } catch {
    return null
  }
}

export const historyLine = (number) =>
  `Could not read the edit history of CodeRabbit's comment on PR #${number}: the review is not asked (a second request would cost a review).`

// When the newest request was made: a trusted request comment or a trusted edit of the box; NaN
// without one (a box ticked by someone else has no time).
function requestedAt({ comments, edited, trusted }) {
  const times = [
    ...comments.filter((c) => isRequest(c, trusted)).map((c) => ms(c.created_at)),
    ms(edited?.at),
  ].filter((time) => !Number.isNaN(time))

  return times.length ? Math.max(...times) : Number.NaN
}

// Whether the review is to be asked now: CodeRabbit has not reviewed, and no request was made, or
// the newest one is spent. Spent: its limit notice came after it and has run out (CodeRabbit does
// not start by itself when its limit resets); or, when the head's CodeRabbit check is known (`check`
// of review: neither running, missing nor finished as a review), CodeRabbit put an unticked box in
// its comment after the request (its limit reset, a push), so it is not on that request.
export function needsRequest({ comments, reviews, edits, trusted, now, check }) {
  if (reviews.some((r) => isCodeRabbit(r) && hasBody(r))) return false
  const state = triggerState({ comments, reviews, edits, trusted })
  if (!state.isMade) return true
  const asked = requestedAt({ comments, edited: state.edited, trusted })
  const box = state.boxes.at(-1)
  const isIdle = check && !check.pending.includes(CODERABBIT.name) && !check.finishedAt
  if (isIdle && box && !findBox(box.body).isTicked && ms(box.updated_at) > asked) return true
  const notice = latestCommentNotice(comments)
  if (notice?.cause !== 'limit' || notice.minutes == null) return false
  const at = ms(notice.at)

  return !(at <= asked) && now >= at + notice.minutes * 60_000
}

// The machine account asks the review once, when it is to be asked, on a PR it opened. `account`
// is the one that opened it, or null to read the token now. Gives 'asked', or null with the line
// for the person said (the person ticks the box then). `memo` lives across the polls of one run.
export function askReview(io, options) {
  const { repository, number, config, comments, reviews, edits, trusted, args = {} } = options
  const { memo = {}, check } = options
  if (memo.isDone) return null
  const now = io.now().getTime()
  if (!needsRequest({ comments, reviews, edits, trusted, now, check })) return null
  memo.isDone = true
  if (args.dryRun) {
    io.log(`Would comment ${REQUEST} on PR #${number} as the machine account.`)
    return null
  }
  const account = options.account ?? machineAccount(io, config)
  const asked = account.login ? askAsMachine(io, { account, repository, number }) : account
  if (asked.isAsked) {
    io.log(`Asked CodeRabbit's review on PR #${number} as the machine account ${account.login}.`)
    return 'asked'
  }
  io.log(
    `${asked.reason} The person ticks CodeRabbit's Trigger review box on PR #${number}, once${NO_BOX}.`,
  )

  return null
}

// `pnpm work pr`: right after the machine account opens the PR, or on a rerun, it asks the review
// when no request was made (a PR just opened has no review to read). `account` is this run's: the
// one that opened the PR, or { reason } when it could not (the App or nobody opened it then).
export function triggerReview(io, options) {
  const { repository, number, config, comments, trusted, account, args } = options
  if (comments.some((c) => isRequest(c, trusted))) return
  if (account?.reason)
    return io.log(
      `The person ticks CodeRabbit's Trigger review box on PR #${number}, once${NO_BOX}: CodeRabbit ignores a bot's request.`,
    )
  const boxes = boxComments(comments)
  const edits = boxes.length ? readEdits(io, boxes) : []
  if (!edits) return io.log(historyLine(number))
  const reviews = account?.url
    ? []
    : ghList(io, { path: `repos/${repository}/pulls/${number}/reviews` })
  askReview(io, { repository, number, config, comments, reviews, edits, trusted, account, args })
}
