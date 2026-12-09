import type { GlobalDbEnv } from '../../../_shared/db/global-db-env'
import type { PageQuery } from '../../../_shared/pagination/page-query'
import { memberRepo } from '../../_repo/member.d1.repo'

export async function listMyCompanies(
  env: GlobalDbEnv,
  { userId, page }: { userId: string; page: PageQuery },
) {
  const { rows, total } = await memberRepo(env).listActiveCompanies(userId, page)

  return { companies: rows, total }
}
