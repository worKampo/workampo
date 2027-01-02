import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { allUsersRepo } from '../../_repo/all-users.d1.repo'
import { AccessError } from '../../errors'

// An account as worKampo's team sees it: its data, which only its person changes, and its companies, each with their
// strongest role there.
export async function userRecord(env: GlobalDbEnv, idOrAltKey: string) {
  const repo = allUsersRepo(env)
  const user = await repo.find(idOrAltKey)
  if (!user) throw new AccessError('access.not_found')

  const companies = await repo.companiesOf(user.id)

  return {
    ...user,
    companies: companies.map(({ status, ...company }) => ({
      ...company,
      isSuspended: status === 'suspended',
    })),
  }
}
