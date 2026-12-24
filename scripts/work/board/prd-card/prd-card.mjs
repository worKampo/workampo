// Ticket 417: the card of a PRD follows its tickets (cycle.md "PRD lifecycle"). Every step is
// best effort: the ticket's own move already happened, so a failed read or write warns and leaves
// the PRD's card to be set by hand.
import {
  actor,
  isHeadedBy,
  parentOf,
  readComments,
  trustedAuthors,
  viewIssue,
} from '../../github-cli/github-cli.mjs'
import { isDeliveryOpen, readSubIssues } from '../../order/order.sub-issues.mjs'
import { readBoardCards } from '../_shared/board-cards.mjs'
import { moveCard } from '../_shared/move-card.mjs'

// A PRD has a card unless it is permanent (work.unorderedPrds); the PRD of a ticket whose card follows
// it is null for an issue with no PRD.
export const hasCard = (prd, config) => Boolean(prd) && !config.work.unorderedPrds.includes(prd)

const prdWithCard = (io, { issue, config }) => {
  // strict: a failed read of the parent is a warning, never "no PRD" (only a 404 is).
  const prd = parentOf(io, { issue, config, strict: true })
  return hasCard(prd, config) ? prd : null
}

/**
 * A ticket was started: its PRD's card goes to Build, whatever column it was in (a closed PRD stays).
 * Returns true when the card moved.
 */
export function startPrd(io, { prd, args, config }) {
  try {
    const issue = viewIssue(io, { number: prd, fields: 'url,state', config })
    if (issue.state === 'CLOSED') return false
    return moveCard(io, { issueUrl: issue.url, column: 'Build', args, config })
  } catch (error) {
    io.warn(`the card of PRD #${prd} is not moved to Build: ${error.message}`)
    return false
  }
}

/**
 * Which column the PRD's card goes to after the card of ticket `number` moved to `column`, or null
 * for none: Ready when no open ticket of the PRD is outside Ready, Backlog when the PRD is in Ready
 * and this ticket left it. A PRD in Build, Done or any later column is not pulled back.
 * `tickets` are the delivery ones: the product session's (`owner:product`) say nothing about the card.
 * `cards` is the board read after the move; the moved ticket counts as in `column`.
 */
export function followColumn({ prd, number, column, cards, tickets }) {
  const columnOf = (n) =>
    n === number ? column : (cards.find((c) => c.number === n)?.column ?? '')
  const prdColumn = columnOf(prd)
  // A ticket that is not a sub-issue of the PRD (only named in its body) says nothing about it.
  if (!tickets.some((t) => t.number === number)) return null
  if (column === 'Ready')
    return tickets.every((t) => columnOf(t.number) === 'Ready') &&
      (prdColumn === '' || prdColumn === 'Backlog')
      ? 'Ready'
      : null
  if (column === 'Backlog') return prdColumn === 'Ready' ? 'Backlog' : null
  return null
}

/**
 * After `pnpm work board move <number> <column>`: moves the PRD's card with `move(prd, column)`
 * when the rule of followColumn says so. Returns { prd, column, moved } or null when it does nothing.
 */
export function followTicket(io, { issue, column, move, config }) {
  if (column !== 'Ready' && column !== 'Backlog') return null
  let prd
  try {
    prd = prdWithCard(io, { issue, config })
    if (!prd) return null
    const { cards } = readBoardCards(io, { config })
    const tickets = readSubIssues(io, { config, prd }).filter(isDeliveryOpen)
    const target = followColumn({ prd, number: issue.number, column, cards, tickets })
    return target ? { prd, column: target, ...move(prd, target) } : null
  } catch (error) {
    io.warn(`the card of the PRD is not checked: ${error.message}`)
    return null
  }
}

// The heading may carry closing hashes ("## Hypothesis ##").
const HYPOTHESIS_SECTION =
  /^##[ \t]+(?:Hypothesis|Hip[oó]tesis)[ \t]*(?:#+[ \t]*)?\r?\n([\s\S]*?)(?=^##[ \t]|(?![\s\S]))/im
const OUTCOME_REVIEW = /^\s*(?:#{1,6}\s*)?Outcome review\b/i
const REVIEW_HEADING = /^\s*(?:#{1,6}\s*)?Outcome review\b[\s:.\-–—]*/i

// Whether a text has anything but whitespace outside its HTML comments. It scans for the comment
// markers instead of replacing them, so text around a comment never joins into a new one; an
// unclosed comment hides the rest of the text.
function hasTextOutsideComments(text) {
  let from = 0
  while (from < text.length) {
    const open = text.indexOf('<!--', from)
    if (text.slice(from, open < 0 ? text.length : open).trim() !== '') return true
    if (open < 0) return false
    const close = text.indexOf('-->', open + 4)
    if (close < 0) return false
    from = close + 3
  }
  return false
}

// A PRD has a hypothesis when its "Hypothesis" section holds more than the template's comment
// (ADR-0034, ADR-0094).
export function hasHypothesis(body) {
  return hasTextOutsideComments((body ?? '').match(HYPOTHESIS_SECTION)?.[1] ?? '')
}

// An "Outcome review" comment is its heading and a result and decision after it (ADR-0094).
function isOutcomeReview(comment, authors) {
  return (
    isHeadedBy(comment, { heading: OUTCOME_REVIEW, authors }) &&
    (comment.body ?? '').replace(REVIEW_HEADING, '').trim() !== ''
  )
}

// The review is the person's: only a comment of the App or the project account counts.
function lacksOutcomeReview(io, { prd, config }) {
  const comments = readComments(io, { repository: config.github.repository, number: prd })
  const authors = trustedAuthors(config)
  return !comments.some((c) => isOutcomeReview(c, authors))
}

/**
 * A ticket was closed: when it was the last open one of its PRD, the PRD is closed as completed and
 * its card goes to Done. A PRD with a hypothesis and no "Outcome review" comment is not closed: it
 * warns, since that review is the person's. `by` names who closed the ticket, for the PRD's comment.
 * Returns the PRD number it closed, else null; a failure warns and never throws.
 */
export function closePrdOfLast(io, { issue, args, config, by = '`pnpm work close`' }) {
  try {
    const prd = prdWithCard(io, { issue, config })
    if (!prd) return null
    const subs = readSubIssues(io, { config, prd })
    // A ticket that is not a sub-issue of the PRD (only named in its body) says nothing about it.
    if (!subs.some((sub) => sub.number === issue.number)) return null
    // The ticket may still read as open right after its close.
    if (subs.some((sub) => sub.number !== issue.number && sub.state === 'open')) return null
    const parent = viewIssue(io, { number: prd, fields: 'url,state,body', config })
    if (parent.state === 'CLOSED') {
      moveCard(io, { issueUrl: parent.url, column: 'Done', args, config })
      return null
    }
    if (hasHypothesis(parent.body) && lacksOutcomeReview(io, { prd, config })) {
      io.warn(
        `PRD #${prd} has a hypothesis and no "Outcome review" comment: it is not closed. ` +
          `The person adds the review, then \`pnpm work close ${issue.number}\` closes the PRD.`,
      )
      return null
    }
    actor(args, io)('gh', [
      'issue',
      'close',
      String(prd),
      '--repo',
      config.github.repository,
      '--reason',
      'completed',
      '--comment',
      `Closed as completed by ${by}: its last open ticket, #${issue.number}, is closed.`,
    ])
    moveCard(io, { issueUrl: parent.url, column: 'Done', args, config })
    return prd
  } catch (error) {
    io.warn(`the PRD of #${issue.number} is not closed: ${error.message}`)
    return null
  }
}
