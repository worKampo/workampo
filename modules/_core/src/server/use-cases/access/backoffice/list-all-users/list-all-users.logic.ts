import { type ListQuery, listCounts } from '@workampo/protocol/list-query'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { allUsersList } from '#domain/access/all-users-list'
import { allUsersRepo } from '../../_repo/all-users.d1.repo'

// Every account, each with the first of its companies by name and how many it has. `companies`: the ones somebody is
// in, to filter by them.
export async function listAllUsers(env: GlobalDbEnv, query: ListQuery) {
  const { rows, total, bySome, byLanguage, inCompany, askingMore } =
    await allUsersRepo(env).page(query)

  return {
    items: rows.map(({ companyName, companyRole, companies, ...user }) => ({
      ...user,
      company: companyName === null ? null : { name: companyName, roleKey: companyRole },
      companies: companies ?? 0,
    })),
    total,
    counts: listCounts(allUsersList, {
      company: inCompany,
      companies: bySome,
      language: byLanguage,
      asks: [{ value: 'more', count: askingMore }],
    }),
    companies: inCompany.map(({ value, name }) => ({ id: value, name })),
  }
}
