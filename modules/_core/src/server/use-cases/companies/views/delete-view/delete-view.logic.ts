import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import {
  type ChangeLimit,
  countChange,
} from '../../../_shared/rate-limit/company-change/company-change'
import { viewRepo } from '../../_repo/view.d1.repo'
import { CompaniesError } from '../../errors'
import { type Company, ownerOf } from '../views.owner'

// A view of the caller, for good. The views are the person's own preferences, not data of the company, so no change of
// them leaves an entry in its history (ADR-0098).
export async function deleteView(
  env: GlobalDbEnv,
  { company, limit, id }: { company: Company; limit: ChangeLimit; id: string },
) {
  const repo = await viewRepo(env, company.shardId)
  const owner = ownerOf(company)
  if (!(await repo.find(owner, id))) throw new CompaniesError('companies.view_not_found')
  await countChange(env, { tenantId: company.tenantId, area: 'views', limit })
  if (!(await repo.remove(owner, id))) throw new CompaniesError('companies.view_not_found')
}
