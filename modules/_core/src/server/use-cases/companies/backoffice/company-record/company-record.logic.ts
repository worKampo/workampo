import { resolveListQuery } from '@workampo/protocol/list-query'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { membersList } from '#domain/companies/members-list'
import { pathOf } from '#domain/companies/units/unit-tree/unit-tree'
import { allCompaniesRepo } from '../../_repo/all-companies.d1.repo'
import { companyProfileRepo } from '../../_repo/company-profile.d1.repo'
import { membersListRepo } from '../../_repo/members/members-list.d1.repo'
import { CompaniesError } from '../../errors'

// A company as worKampo's team sees it, whatever its state: its data, its owner and its people, each with the role of
// their strongest access. Who is only invited is not one of them.
export async function companyRecord(env: GlobalDbEnv, idOrAltKey: string) {
  const company = await allCompaniesRepo(env).find(idOrAltKey)
  if (!company) throw new CompaniesError('companies.not_found')
  const { shardId, ...data } = company
  const [profile, { rows }] = await Promise.all([
    companyProfileRepo(env, shardId).then((repo) => repo.find(company.id)),
    membersListRepo(env, shardId).then((repo) =>
      repo.page({
        tenantId: company.id,
        branches: [pathOf('', company.id)],
        everyone: true,
        // All of them: how many a company may have is already limited, and the record searches them itself.
        query: {
          ...resolveListQuery(membersList, { filters: { state: ['active', 'suspended'] } }),
          pageSize: Number.MAX_SAFE_INTEGER,
        },
      }),
    ),
  ])
  const people = rows.map(({ id, name, email, state, roleKey }) => ({
    id,
    name,
    email,
    isSuspended: state === 'suspended',
    roleKey,
  }))
  const owner = people.find(({ roleKey }) => roleKey === 'owner')

  return {
    ...data,
    language: profile?.defaultLanguage ?? null,
    owner: owner ? { id: owner.id, name: owner.name, email: owner.email } : null,
    people,
  }
}
