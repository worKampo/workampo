import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { ViewTable } from '#domain/companies/views/saved-view/saved-view'
import {
  type ChangeLimit,
  countChange,
} from '../../../_shared/rate-limit/company-change/company-change'
import { viewRepo } from '../../_repo/view.d1.repo'
import { CompaniesError } from '../../errors'
import { type Company, ownerOf } from '../views.owner'

// The view the caller is in now, which the table opens with next time, on any device. Its id is not checked: a
// predefined one lives in the screen, which opens the home view when it does not know the id.
export async function rememberView(
  env: GlobalDbEnv,
  {
    company,
    limit,
    input,
  }: { company: Company; limit: ChangeLimit; input: { table: ViewTable; view: string } },
) {
  await countChange(env, { tenantId: company.tenantId, area: 'view_choices', limit })
  const repo = await viewRepo(env, company.shardId)
  // The caller left the company meanwhile: the same answer as from their next request on.
  if (!(await repo.use(ownerOf(company), { ...input, at: new Date().toISOString() })))
    throw new CompaniesError('companies.not_found')
}
