// The whole order of the board (ADR-0094): every card's rank, from the same reads as `next` and `start`.
import { laneOfPrd } from '../../lanes/lanes.mjs'
import { readSubIssues } from '../order.sub-issues.mjs'
import { readOpenBlockers, readOpenPrds } from '../readers/readers.mjs'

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
 * The open PRDs in the agreed order: { chain, unordered }. chain is [{ number, title, milestone, by }],
 * by the open blockers, in the order of the chain (MVP before Post-MVP, then any without a milestone, '' as its
 * milestone); unordered is [{ number, title }], the open work.unorderedPrds. Throws when a read fails.
 * With `lane`, the chain is that lane's: only its PRDs, and a blocker that is an open PRD of the other
 * lane is ignored (ADR-0094); `unordered` is the same.
 */
export function readPrdOrder(io, { config, lane }) {
  const unordered = config.work.unorderedPrds
  const all = readOpenPrds(io, { config })
  const laneOf = new Map(all.map((p) => [p.number, laneOfPrd(p)]))
  const open = all.filter((p) => !unordered.includes(p.number) && (!lane || laneOfPrd(p) === lane))
  const sets = [
    ...MILESTONES.map((name) => open.filter((p) => p.milestone?.title === name)),
    open.filter((p) => !MILESTONES.includes(p.milestone?.title)),
  ]
  const chain = sets.flatMap((set) => {
    const nodes = set.map((p) => ({
      number: p.number,
      by: readOpenBlockers(io, { config, number: p.number }).filter(
        (n) => !lane || (laneOf.get(n) ?? lane) === lane,
      ),
    }))
    return chainOrder(nodes).map((number) => {
      const { title, milestone } = set.find((p) => p.number === number)
      return {
        number,
        title,
        milestone: milestone?.title ?? '',
        by: nodes.find((n) => n.number === number).by,
      }
    })
  })
  return {
    chain,
    unordered: all
      .filter((p) => unordered.includes(p.number))
      .map(({ number, title }) => ({ number, title })),
  }
}

/**
 * The cards in their agreed order, as a list of issue numbers: the open PRDs outside
 * work.unorderedPrds in the order of their chain (MVP before Post-MVP), each followed by its
 * sub-issues in order. The PRDs without order are not in it: their cards, like any other outside
 * the order, share one rank (last) and keep the board's order. Throws when a read fails.
 */
export function readTicketOrder(io, { config }) {
  const { chain } = readPrdOrder(io, { config })
  return chain.flatMap(({ number: prd }) => [
    prd,
    ...readSubIssues(io, { config, prd }).map((s) => s.number),
  ])
}

/** The rank of an issue in the order; Infinity, the same for all, for one outside it, so it goes last. */
export const rankOf = (order) => {
  const ranks = new Map(order.map((n, i) => [n, i]))
  return (number) => ranks.get(number) ?? Number.POSITIVE_INFINITY
}
