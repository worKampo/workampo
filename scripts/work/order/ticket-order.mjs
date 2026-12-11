// The whole order of the board (ADR-0091): every card's rank, from the same reads as `next` and `start`.
import { readOpenBlockers, readOpenPrds } from './readers.mjs'
import { readSubIssues } from './sub-issues.mjs'

const MILESTONES = ['MVP', 'Post-MVP']

// Kahn's algorithm over the open blockers inside the set; the lowest number goes first among
// the free ones, and a cycle (a broken chain) ends the list by number rather than looping.
function chainOrder(prds) {
  const numbers = new Set(prds.map((p) => p.number))
  const waiting = new Map(prds.map((p) => [p.number, p.by.filter((n) => numbers.has(n))]))
  const sorted = []
  while (waiting.size) {
    const free = [...waiting].filter(([, by]) => by.every((n) => !waiting.has(n)))
    const [number] = (free.length ? free : [...waiting]).sort(([a], [b]) => a - b)[0]
    sorted.push(number)
    waiting.delete(number)
  }
  return sorted
}

/**
 * The cards in their agreed order, as a list of issue numbers: the open PRDs outside
 * work.unorderedPrds in the order of their chain (MVP before Post-MVP), each followed by its
 * sub-issues in order. The PRDs without order are not in it: their cards, like any other outside
 * the order, share one rank (last) and keep the board's order. Throws when a read fails.
 */
export function readTicketOrder(io, { config }) {
  const unordered = config.work.unorderedPrds
  const open = readOpenPrds(io, { config }).filter((p) => !unordered.includes(p.number))
  const sets = [
    ...MILESTONES.map((name) => open.filter((p) => p.milestone?.title === name)),
    open.filter((p) => !MILESTONES.includes(p.milestone?.title)),
  ]
  const chain = sets.flatMap((set) =>
    chainOrder(
      set.map((p) => ({
        number: p.number,
        by: readOpenBlockers(io, { config, number: p.number }),
      })),
    ),
  )
  return chain.flatMap((prd) => [prd, ...readSubIssues(io, { config, prd }).map((s) => s.number)])
}

/** The rank of an issue in the order; Infinity, the same for all, for one outside it, so it goes last. */
export const rankOf = (order) => {
  const ranks = new Map(order.map((n, i) => [n, i]))
  return (number) => ranks.get(number) ?? Number.POSITIVE_INFINITY
}
