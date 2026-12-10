import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { PageQuery } from '@workampo/server/http/page-query'
import { memberRepo } from '../../_repo/member.d1.repo'

export async function listMyCompanies(
  env: GlobalDbEnv,
  { userId, page }: { userId: string; page: PageQuery },
) {
  const { rows, total } = await memberRepo(env).listActiveCompanies(userId, page)

  return { companies: rows, total }
}
