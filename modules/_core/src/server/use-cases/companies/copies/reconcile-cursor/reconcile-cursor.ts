// paid-plan(ADR-0096): D1 Free allows 50 queries per Worker invocation (a batch counts as one), shared
// by the daily cron's tasks (1 to expire counters, 1 to purge sign-in attempts, 18 to purge creation requests, and
// what finishing removals spends, 1 to 11, which comes out of this one's): the reconcile of the
// copies takes 28 and stops when they run out, which in a shard covers some 270 members or 360 companies
// a run. Each run starts at another row (startOfDay) and wraps to the beginning, so a bigger shard is
// covered over several days rather than in one, and visits the shards from another one (rotated), so a
// shard late in the list is not left without queries every day.
// Upgrade: on Workers Paid (1,000 queries per invocation), raise RECONCILE_QUERIES.
export const RECONCILE_QUERIES = 28

export type QueryBudget = { take: (queries: number) => boolean }

// Spends queries from what the run has left; false, spending nothing, when they do not fit.
export function queryBudget(total = RECONCILE_QUERIES): QueryBudget {
  let left = total

  return {
    take: (queries) => {
      if (queries > left) return false
      left -= queries

      return true
    },
  }
}

// A share of `budget` of at most `cap` queries, so one task cannot leave the others without any.
export function cappedBudget(budget: QueryBudget, cap: number): QueryBudget {
  const own = queryBudget(cap)

  return { take: (queries) => own.take(queries) && budget.take(queries) }
}

const DAY_MS = 24 * 60 * 60 * 1000
// The golden ratio's fraction: the starts of consecutive days fall far apart and fill the table evenly.
const GOLDEN = 0.618_033_988_749_895

// Where in a table the day's run starts, as a fraction of its rows: the same all day, another the next.
export function startOfDay(now: Date) {
  return (Math.floor(now.getTime() / DAY_MS) * GOLDEN) % 1
}

// The day's plan over the shards: their order, from the one at floor(start × shards) and wrapping, and
// where each table's walk begins, the rest of start × shards. The two come apart, so the shard that leads
// starts its walk anywhere in its tables, not only in its share of [0, 1).
export function dayPlan<T>(shards: readonly T[], start: number) {
  const scaled = start * shards.length
  const from = Math.floor(scaled)
  return { order: [...shards.slice(from), ...shards.slice(0, from)], rowStart: scaled - from }
}

// A page of a table by id: the first one from the row at floor(start × rows), the next ones after a
// cursor and, once wrapped to the beginning, before the run's first row.
export type PageQuery = { start: number } | { after: string; before?: string }

export type Walk = { query: PageQuery; startId?: string }

// The page that follows one that read `ids`, or undefined when the walk is back at its start.
export function nextWalk(
  walk: Walk,
  { ids, pageSize }: { ids: readonly string[]; pageSize: number },
): Walk | undefined {
  const startId = walk.startId ?? ids[0]
  if (startId === undefined) return undefined
  const last = ids.length >= pageSize ? ids.at(-1) : undefined
  const wrapped = 'before' in walk.query

  if (last !== undefined)
    return { query: wrapped ? { after: last, before: startId } : { after: last }, startId }

  return wrapped ? undefined : { query: { after: '', before: startId }, startId }
}
