import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { Usage } from '#domain/_shared/platform-setting/platform-setting'
import { coreLimits } from '#module'
import { readLimit, readPersonLimits } from '../../_shared/read-limit/read-limit'
import { companyUsageRepo } from '../_repo/company-usage.d1.repo'
import { ownedCompaniesRepo } from '../_repo/owned-companies.d1.repo'

type Company = { tenantId: string; shardId: string }

export const maxPeopleOf = (env: GlobalDbEnv, tenantId: string) =>
  readLimit(env, { setting: coreLimits['core.max-people'], tenantId })

// The people of a company, those invited too, and how many it may have.
export async function peopleUsage(
  env: GlobalDbEnv,
  { company: { tenantId, shardId }, at }: { company: Company; at: Date },
): Promise<Usage> {
  const [used, max] = await Promise.all([
    companyUsageRepo(env, shardId).then((repo) => repo.people({ tenantId, at: at.toISOString() })),
    maxPeopleOf(env, tenantId),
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

// The companies each of these people owns, and how many they may own.
export async function ownedUsage(
  env: GlobalDbEnv,
  userIds: readonly string[],
): Promise<(userId: string) => Usage> {
  const [rows, maxOf] = await Promise.all([
    ownedCompaniesRepo(env).counts(userIds),
    readPersonLimits(env, { setting: coreLimits['core.max-owned'], userIds }),
  ])
  const owned = new Map(rows.map((row) => [row.userId, row.owned]))

  return (userId) => ({ used: owned.get(userId) ?? 0, max: maxOf(userId) })
}
