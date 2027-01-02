import { type ListQuery, listCounts } from '@workampo/protocol/list-query'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { allCompaniesList, NEW_COMPANY_DAYS } from '#domain/companies/all-companies-list'
import { allCompaniesRepo } from '../../_repo/all-companies.d1.repo'

const DAY_MS = 24 * 60 * 60 * 1000

export async function listAllCompanies(env: GlobalDbEnv, query: ListQuery) {
  const newSince = new Date(Date.now() - NEW_COMPANY_DAYS * DAY_MS).toISOString()
  const { rows, total, byState, bySize, newCompanies, askingMore } = await allCompaniesRepo(
    env,
  ).page({ query, newSince })

  return {
    items: rows.map(({ ownerId, ownerName, ownerEmail, ...company }) => ({
      ...company,
      owner:
        ownerId === null || ownerEmail === null
          ? null
          : { id: ownerId, name: ownerName, email: ownerEmail },
    })),
    total,
    counts: listCounts(allCompaniesList, {
      state: byState,
      people: bySize,
      created: [{ value: 'week', count: newCompanies }],
      asks: [{ value: 'more', count: askingMore }],
    }),
  }
}
