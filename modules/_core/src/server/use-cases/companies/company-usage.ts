import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { Usage } from '#domain/_shared/platform-setting/platform-setting'
import { coreLimits } from '#module'
import { readLimit } from '../_shared/read-limit/read-limit'
import { companyUsageRepo } from './_repo/company-usage.d1.repo'

type Company = { tenantId: string; shardId: string }

// The people of a company, those invited too, and how many it may have.
export async function peopleUsage(
  env: GlobalDbEnv,
  { company: { tenantId, shardId }, at }: { company: Company; at: Date },
): Promise<Usage> {
  const [used, max] = await Promise.all([
    companyUsageRepo(env, shardId).then((repo) => repo.people({ tenantId, at: at.toISOString() })),
    readLimit(env, { setting: coreLimits['core.max-people'], tenantId }),
  ])

  return { used, max }
}

// The places in its structure, and how many it may have.
export async function placesUsage(
  env: GlobalDbEnv,
  { tenantId, shardId }: Company,
): Promise<Usage> {
  const [used, max] = await Promise.all([
    companyUsageRepo(env, shardId).then((repo) => repo.places(tenantId)),
    readLimit(env, { setting: coreLimits['core.max-places'], tenantId }),
  ])

  return { used, max }
}
