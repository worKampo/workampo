import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { ProblemError } from '@workampo/server/http/problem-json'
import type { ErrorCode } from '#domain/errors'
import { allUsersRepo } from '../../_repo/all-users.d1.repo'

// An account as worKampo's team sees it: its data, which only its person changes, and its companies, each with their
// strongest role there.
export async function userRecord(env: GlobalDbEnv, idOrAltKey: string) {
  const repo = allUsersRepo(env)
  const user = await repo.find(idOrAltKey)
  // The general one: a text of this domain's own would weigh on the sign-in page of the app.
  if (!user) throw new ProblemError<ErrorCode>({ code: 'api.not_found', status: 404 })

  const companies = await repo.companiesOf(user.id)

  return {
    ...user,
    companies: companies.map(({ status, ...company }) => ({
      ...company,
      isSuspended: status === 'suspended',
    })),
  }
}
