import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { createMiddleware } from 'hono/factory'
import { resolveTenant } from '../_shared/tenancy/resolve-tenant'
import type { SessionVariables } from '../access/require-session.middleware'
import type { AppEnv } from '../env'
import { memberRepo } from './_repo/member.d1.repo'
import { shardMemberRepo } from './_repo/shard-member.d1.repo'
import { unitRepo } from './_repo/unit.d1.repo'
import { completeForCreator } from './creation/create-company/complete-in-shard.logic'
import { CompaniesError } from './errors'

export type CompanyVariables = {
  company: { tenantId: string; slug: string; name: string; shardId: string; memberId: string }
}

// Runs after requireSession. Every refusal is the same 404, so a caller cannot tell a foreign company from a missing one.
// The index in DB_GLOBAL finds the company and its shard; the member in the shard, the source of its
// status, must be there and active too (ADR-0095 point 9).
export const requireMember = createMiddleware<{
  Bindings: AppEnv['Bindings']
  Variables: AppEnv['Variables'] & SessionVariables & CompanyVariables
}>(async (c, next) => {
  const slug = resolveTenant(c.req.url, {
    mode: c.var.env.TENANT_ROUTING,
    hostSuffix: c.var.env.TENANT_HOST_SUFFIX,
  })
  const { userId } = c.var.session
  const company = slug ? await memberRepo(c.env).findActiveMembership({ slug, userId }) : undefined
  if (!company || !(await isMemberInShard(c.env, { company, userId })))
    throw new CompaniesError('companies.not_found')

  c.set('company', company)
  await next()
})

// An active member of a company that has its root. A company without a root is half-created (its shard
// batch never landed, the member with it): its creator completes it here and enters (#161); anyone else
// gets the 404 and completes nothing.
async function isMemberInShard(
  env: GlobalDbEnv,
  { company, userId }: { company: CompanyVariables['company']; userId: string },
) {
  const { tenantId, memberId, shardId } = company
  const [units, members] = await Promise.all([
    unitRepo(env, shardId),
    shardMemberRepo(env, shardId),
  ])
  const isActive = () => members.isActive({ tenantId, memberId, userId })
  const [hasRoot, active] = await Promise.all([units.hasRoot(tenantId), isActive()])
  if (hasRoot) return active

  return (await completeForCreator(env, { company, userId })) && isActive()
}
