import { positionCard, readBoardCards } from '../board/_shared/board-cards.mjs'
import { boardIo } from '../board/_shared/move-card.mjs'
import { sortMoves } from '../board/place/place.mjs'
import { ORDERED_COLUMNS } from '../board-move/board-move.mjs'
import { actor } from '../github-cli/github-cli.mjs'
import { rankOf, readTicketOrder } from '../order/ticket-order/ticket-order.mjs'

// `pnpm work board sort <column>`: puts the cards of Ready or Backlog in the order of ADR-0094.
// Cards of Mantenimiento and Diferido técnico, and any outside the order, go last, as they were.
export function boardSort(io, { args, config }) {
  const { column } = args
  if (!ORDERED_COLUMNS.includes(column))
    throw new Error(`Refused:\n- board sort takes ${ORDERED_COLUMNS.join(' or ')}, not "${column}"`)
  let board
  let rank
  try {
    board = readBoardCards(io, { config })
    rank = rankOf(readTicketOrder(io, { config }))
  } catch (error) {
    throw new Error(`Refused: the board or the order cannot be read: ${error.message}`)
  }
  const { projectId, cards } = board
  const total = cards.filter((card) => card.column === column).length
  const moves = sortMoves({ cards, column, rank })
  const act = actor(args, boardIo(io))
  const idOf = (number) => cards.find((card) => card.number === number).id
  let done = 0
  try {
    for (const { number, after } of moves) {
      positionCard(act, {
        projectId,
        itemId: idOf(number),
        afterId: after === null ? null : idOf(after),
      })
      done++
    }
  } catch (error) {
    throw new Error(
      `${column} is only partly sorted (${done} of ${moves.length} moves done): ${error.message}\nRun it again: it only moves what is out of place.`,
    )
  }
  const moved = moves.map((move) => move.number)
  io.log(
    args.json
      ? JSON.stringify({ column, cards: total, moved, dryRun: args.dryRun })
      : `${column}: ${total} cards, ${moved.length ? `${moved.length} moved (${moved.map((n) => `#${n}`).join(', ')})` : 'already in order'}${args.dryRun ? ' (dry run: nothing written)' : ''}`,
  )
}
