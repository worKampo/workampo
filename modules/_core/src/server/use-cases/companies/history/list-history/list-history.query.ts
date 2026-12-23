import { type CursorPosition, cursorQuerySchema } from '@workampo/server/http/cursor-query'
import { z } from 'zod'
import { historyList } from '#domain/companies/history/_shared/history-list'
import type { HistoryFilters } from '#domain/companies/history/history-sources/history-sources'

export type HistoryQuery = {
  pageSize: number
  descending: boolean
  cursor: CursorPosition | null
  filters: HistoryFilters
}

const DEFAULT_PERIOD_MS = 30 * 24 * 60 * 60 * 1000

// Values of one filter, more than anyone picks on a screen.
const MAX_VALUES = 100

// One instant or none, written as the entries keep theirs, which compare as text.
const instant = z
  .array(z.iso.datetime())
  .max(1)
  .transform(([given]) => (given === undefined ? undefined : new Date(given).toISOString()))

// Always a period, the last 30 days when none is given: a rare filter reads the whole history only when asked to.
export const historyQuerySchema = cursorQuerySchema(historyList).transform(
  ({ pageSize, sort, cursor, filters }, context): HistoryQuery => {
    const crowded = Object.entries(filters).find(([, values]) => values.length > MAX_VALUES)
    if (crowded) {
      context.addIssue({ code: 'custom', path: [`f.${crowded[0]}`], message: 'invalid' })
      return z.NEVER
    }
    const { from = [], to = [] } = filters
    const [start, end] = [instant.safeParse(from), instant.safeParse(to)]
    if (!start.success || !end.success) {
      context.addIssue({
        code: 'custom',
        path: [start.success ? 'f.to' : 'f.from'],
        message: 'invalid',
      })
      return z.NEVER
    }
    const until = end.data ?? null
    const lastDay = until === null ? Date.now() : Date.parse(until)

    return {
      pageSize,
      descending: sort.startsWith('-'),
      cursor,
      filters: {
        from: start.data ?? cursor?.since ?? new Date(lastDay - DEFAULT_PERIOD_MS).toISOString(),
        to: until,
        areas: filters.area ?? [],
        actions: filters.action ?? [],
        actorIds: filters.actorId ?? [],
        targetIds: filters.targetId ?? [],
        unitIds: filters.unitId ?? [],
      },
    }
  },
)
