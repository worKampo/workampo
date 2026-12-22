import { positionCard, readBoardCards } from '../board/_shared/board-cards.mjs'
import { boardIo, moveCard } from '../board/_shared/move-card.mjs'
import { afterProblems, anchorByRank, isInPlace } from '../board/place/place.mjs'
import { followTicket } from '../board/prd-card/prd-card.mjs'
import { actor, viewIssue } from '../github-cli/github-cli.mjs'
import { rankOf, readTicketOrder } from '../order/ticket-order/ticket-order.mjs'

// The columns that follow the order of ADR-0094: a card moved there without options takes its place in it.
export const ORDERED_COLUMNS = ['Ready', 'Backlog']

const where = (after) => (after === null ? 'first' : `after #${after}`)

// Reads the board and decides where the card goes, before anything is written: { projectId, cards,
// after } (after: an issue number, or null for first), null when nothing is to be placed.
function planPlace(io, { args, config, number }) {
  const explicit = args.first || args.after !== undefined
  if (!explicit && !ORDERED_COLUMNS.includes(args.column)) return null
  let board
  try {
    board = readBoardCards(io, { config })
  } catch (error) {
    if (explicit) throw new Error(`Refused: the board cannot be read: ${error.message}`)
    io.warn(`the card is not placed: the board cannot be read: ${error.message}`)
    return null
  }
  const { cards } = board
  const base = { number, column: args.column, cards }
  if (args.after !== undefined) {
    const problems = afterProblems({ ...base, after: args.after })
    if (problems.length) throw new Error(`Refused:\n${problems.map((p) => `- ${p}`).join('\n')}`)
    return { ...board, after: args.after }
  }
  if (args.first) return { ...board, after: null }
  try {
    const rank = rankOf(readTicketOrder(io, { config }))
    return { ...board, after: anchorByRank({ ...base, rank }) }
  } catch (error) {
    io.warn(`the card is not placed: the order cannot be read: ${error.message}`)
    return null
  }
}

// The card is already in its column: puts it in its place. Returns 'placed', 'in place' or 'not placed'.
function place(io, { args, config, number, plan }) {
  const { cards, after } = plan
  if (isInPlace({ cards, number, column: args.column, after })) return 'in place'
  try {
    const itemOf = (list, n) => list.find((card) => card.number === n)?.id
    // A card new to the board is not in the first read.
    const itemId = itemOf(cards, number) ?? itemOf(readBoardCards(io, { config }).cards, number)
    if (!itemId) throw new Error(`#${number} is not on the board`)
    const afterId = after === null ? null : itemOf(cards, after)
    positionCard(actor(args, boardIo(io)), { projectId: plan.projectId, itemId, afterId })
    return 'placed'
  } catch (error) {
    io.warn(`the card moved but is not placed: ${error.message}`)
    return 'not placed'
  }
}

// Moves one card and places it; returns { moved, placed, after } (placed null when nothing was placed).
function moveOne(io, { args, config, number, issue }) {
  const quiet = args.json ? { ...io, log: () => {} } : io
  const plan = planPlace(io, { args, config, number })
  const moved = moveCard(quiet, {
    issueUrl: issue.url,
    column: args.column,
    args,
    config,
    strict: true,
  })
  let placed = null
  if (plan && args.dryRun)
    quiet.log(`Would place #${number} ${where(plan.after)} in ${args.column}.`)
  else if (plan && moved) placed = place(io, { args, config, number, plan })
  return { moved, placed, plan }
}

const summary = ({ number, column, moved, placed, plan }) => {
  const said = moved ? `card moved to ${column}` : 'card not moved'
  const putAt = placed === 'placed' || placed === 'in place' ? `, ${where(plan.after)}` : ''
  return `#${number}: ${said}${putAt}${placed === 'in place' ? ' (already in place)' : ''}`
}

export function boardMove(io, { args, config }) {
  const [number] = args.numbers
  const issue = viewIssue(io, { number, fields: 'number,url,body', config })
  const { moved, placed, plan } = moveOne(io, { args, config, number, issue })
  // Ticket 417: the card of the ticket's PRD follows it into Ready, or back to Backlog.
  // A dry run follows too, to show what the PRD's card would do.
  const prd =
    moved || args.dryRun
      ? followTicket(io, {
          issue,
          column: args.column,
          config,
          move: (prdNumber, column) => {
            const prdArgs = {
              ...args,
              numbers: [prdNumber],
              column,
              first: false,
              after: undefined,
            }
            const prdIssue = viewIssue(io, { number: prdNumber, fields: 'number,url,body', config })
            const result = moveOne(io, {
              args: prdArgs,
              config,
              number: prdNumber,
              issue: prdIssue,
            })
            if (args.dryRun) {
              if (!args.json) io.log(`Would move the card of PRD #${prdNumber} to ${column}.`)
            } else if (!args.json) io.log(summary({ number: prdNumber, column, ...result }))
            return { moved: result.moved }
          },
        })
      : null
  io.log(
    args.json
      ? JSON.stringify({
          number,
          column: args.column,
          moved,
          ...(plan && { placed: placed === 'placed' || placed === 'in place', after: plan.after }),
          ...(prd && { prd: { number: prd.prd, column: prd.column, moved: prd.moved } }),
        })
      : summary({ number, column: args.column, moved, placed, plan }),
  )
}
