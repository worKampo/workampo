// CodeRabbit's "Trigger review" box, in its summary comment: in the no-customers mode the App asks
// the review by ticking it, once. A request was already made when a trusted author commented
// "@coderabbitai review", CodeRabbit submitted a review with a body, the box is ticked, or a trusted
// editor edited the box's comment (its edit history). Only the box's line of CodeRabbit's text is
// read, and only that line is changed.
import { ghList, isCodeRabbit } from '../review/reviewers.mjs'

const BOX =
  /^(\s*(?:>\s*)?- \[)([ xX])(\] <!--\s*\{\s*"checkboxId"\s*:\s*"[^"]+"\s*\}\s*--> Trigger review\s*)$/
export const REQUEST = '@coderabbitai review'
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

// The body with only the box's line ticked; null when there is no unticked box.
export function tickBody(body) {
  const box = findBox(body)
  if (!box || box.isTicked) return null
  const lines = body.split('\n')
  lines[box.at] = lines[box.at].replace(BOX, '$1x$3')

  return lines.join('\n')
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
  `Could not read the edit history of CodeRabbit's comment on PR #${number}: nothing is ticked nor asked (a second request would cost a review).`

export function askByComment(io, { repository, number }) {
  io.run('gh', ['pr', 'comment', String(number), '--repo', repository, '--body-file', '-'], {
    input: `${REQUEST}\n`,
  })
}

// Ticks the newest box as the App, after reading its comment again: a box ticked meanwhile is left
// alone. The whole body is written back, so a summary CodeRabbit edits between the read and the
// write loses that edit until its next one: a window of one request, accepted. A refused edit falls
// back to the App's comment. Gives 'ticked', 'asked' or null.
export function tickBox(io, { repository, number, box, ask }) {
  const path = `repos/${repository}/issues/comments/${box.id}`
  const body = tickBody(JSON.parse(io.run('gh', ['api', path])).body)
  if (body === null) return null
  try {
    io.run('gh', ['api', '--method', 'PATCH', path, '--input', '-'], {
      input: JSON.stringify({ body }),
    })
  } catch {
    ask()
    io.log(
      `The App could not tick CodeRabbit's Trigger review box on PR #${number}: it asked with ${REQUEST} instead. Note it in the issue.`,
    )
    return 'asked'
  }
  io.log(`Ticked CodeRabbit's Trigger review box on PR #${number}, as the App.`)

  return 'ticked'
}

// `pnpm work pr`: asks the review once, by the box, when no request was made. `ask` is the App's
// comment of `pr` (it honours --dry-run).
export function triggerReview(io, { repository, number, comments, trusted, ask, args }) {
  if (comments.some((c) => isRequest(c, trusted))) return
  const boxes = boxComments(comments)
  if (!boxes.length)
    return io.log(
      `CodeRabbit's Trigger review box is not on the PR yet: pnpm work review ${number} ticks it.`,
    )
  const edits = readEdits(io, boxes)
  if (!edits) return io.log(historyLine(number))
  const reviews = ghList(io, { path: `repos/${repository}/pulls/${number}/reviews` })
  if (triggerState({ comments, reviews, edits, trusted }).isMade) return
  if (args.dryRun) return io.log(`Would tick CodeRabbit's Trigger review box on PR #${number}.`)
  tickBox(io, { repository, number, box: boxes.at(-1), ask })
}
