import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { allCompaniesRepo } from '../../../_repo/all-companies.d1.repo'
import { companyUsageRepo } from '../../../_repo/company-usage.d1.repo'
import { CompaniesError } from '../../../errors'
import { limitUses } from '../_shared/limit-uses'

// What a company uses of each of its limits. The saved views are counted for each person in each table, so they have
// no figure for the whole company.
export async function companyLimits(env: GlobalDbEnv, idOrAltKey: string) {
  const at = new Date().toISOString()
  const company = await allCompaniesRepo(env).find(idOrAltKey)
  if (!company) throw new CompaniesError('companies.not_found')
  const { id: tenantId, shardId } = company
  const usage = await companyUsageRepo(env, shardId)
  const [people, places] = await Promise.all([
    usage.people({ tenantId, at }),
    usage.places(tenantId),
  ])

  return {
    items: await limitUses(env, {
      owner: { tenantId, userId: null },
      used: { 'core.max-people': people, 'core.max-places': places },
    }),
  }
}
