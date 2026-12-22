// Ticket 302: fakes for the board's cards in their order and the order of PRDs behind it.
import { orderResponses, prd, sub } from '../../start/start.test-support.mjs'
import { BOARD_API } from '../../test-support/fake-io.mjs'
import { CONFIG } from '../../test-support/fixtures.mjs'

export const REPO = CONFIG.github.repository
export const COLUMNS = ['Backlog', 'Ready', 'Define', 'Build', 'Review', 'Done']

// The Status field of the board with every column the order cares about.
export const BOARD_COLUMNS = {
  ...BOARD_API,
  'gh project field-list': {
    fields: [
      { id: 'F1', name: 'Status', options: COLUMNS.map((name) => ({ id: `O-${name}`, name })) },
    ],
  },
}

// [number, column] in the board's order, as the GraphQL read of the items prints it.
export const card = ([number, column]) => ({
  id: `I-${number}`,
  content: { number, repository: { nameWithOwner: REPO } },
  fieldValueByName: column ? { name: column } : null,
})
export const page = (cards, { next = null, id = 'P1' } = {}) => ({
  data: {
    organization: {
      projectV2: {
        id,
        items: {
          pageInfo: { hasNextPage: next !== null, endCursor: next },
          nodes: cards.map(card),
        },
      },
    },
  },
})

// PRD 10, then PRD 11 (blocked by 10), then Mantenimiento (384) and Diferido técnico (390).
export const ORDER = orderResponses({
  openPrds: [prd(11), prd(10), prd(384), prd(390, 'Post-MVP')],
  blockedBy: { 11: [10] },
  subIssues: {
    10: [sub(101), sub(102), sub(103)],
    11: [sub(111), sub(112)],
    384: [sub(500)],
    390: [sub(900)],
  },
})
// The numbers in that order: Mantenimiento (384) and Diferido técnico (390) are outside it.
export const ORDERED = [10, 101, 102, 103, 11, 111, 112]

// Answers the reads of the board with `cards` and records nothing else; `pages` serves several in turn.
export const boardReads = (...pages) => {
  let at = 0
  return () => pages[Math.min(at++, pages.length - 1)]
}
export const mutations = (io) =>
  io.calls.map((call) => call.join(' ')).filter((call) => call.startsWith('gh api -X POST graphql'))
