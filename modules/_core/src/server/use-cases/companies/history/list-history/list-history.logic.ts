import type { CursorPage } from '@workampo/protocol/cursor-query'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { encodeCursor } from '@workampo/server/http/cursor-query'
import { historySources } from '#domain/companies/history/history-sources/history-sources'
import { historyRepo } from '../../_repo/history/history.d1.repo'
import { supportHistoryRepo } from '../../_repo/history/support-history.d1.repo'
import type { CompanyVariables } from '../../require-member.middleware'
import { type Entry, entryView, type HistoryEntry } from '../_shared/history-entry.logic'
import { namesOf } from '../_shared/history-names.logic'
import type { HistoryQuery } from './list-history.query'

type Company = CompanyVariables['company']

// A page of the company's history: its own entries and support's, merged by date.
export async function listHistory(
  env: GlobalDbEnv,
  { company, query }: { company: Company; query: HistoryQuery },
): Promise<CursorPage<HistoryEntry>> {
  const { tenantId } = company
  const { pageSize, descending, cursor, filters } = query
  const sources = historySources(filters, { companyId: tenantId })
  // One more than the page: it says whether anything is left.
  const page = { tenantId, descending, after: cursor, limit: pageSize + 1 }
  const [own, support] = await Promise.all([
    sources.own &&
      (await historyRepo(env, company.shardId)).read({ ...page, filters: sources.own }),
    sources.support && supportHistoryRepo(env).read({ ...page, filters: sources.support }),
  ])

  const found = [
    ...(own?.entries ?? []),
    ...(support ?? []).map((entry): Entry => ({ ...entry, actorId: null })),
  ].sort((a, b) => (descending ? compare(b, a) : compare(a, b)))
  const entries = found.slice(0, pageSize)
  const last = entries.at(-1)
  const names = await namesOf(env, { company, entries, touched: own?.units, people: own?.people })

  return {
    items: entries.map((entry) => entryView(entry, names)),
    nextCursor:
      last && found.length > pageSize
        ? encodeCursor({ at: last.createdAt, id: last.id, since: filters.from })
        : null,
  }
}

// As SQLite compares them: by code unit, never by language.
function compare(a: Entry, b: Entry): number {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1
  return a.id < b.id ? -1 : 1
}
