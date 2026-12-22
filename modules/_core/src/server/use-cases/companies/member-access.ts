import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { MemberAccess } from '#domain/companies/permissions/can/can'
import { memberAccessRepo } from './_repo/members/member-access.d1.repo'
import { systemRoles } from './_repo/members/system-roles.d1.repo'

// The single read point of a user's access to a company, what can() receives (#591, decision 5 of #74): one batch
// in the shard and the system roles kept per Worker instance; a person's accesses are never kept between calls.
// The status is the shard member's, the source (ADR-0095 point 4): a member leaving reads leaving though the
// membership in DB_GLOBAL still reads active. An access reads active only while its unit is: the tree keeps every
// unit above an active one active (unit-activation.d1.repo.ts), so an access under a turned-off unit reads
// inactive too (E6). Undefined when the user has no member in the company.
export async function readMemberAccess(
  env: GlobalDbEnv,
  { tenantId, shardId, userId }: { tenantId: string; shardId: string; userId: string },
): Promise<{ memberId: string; access: MemberAccess } | undefined> {
  const [read, roles] = await Promise.all([
    (await memberAccessRepo(env, shardId)).read({ tenantId, userId }),
    systemRoles(env),
  ])
  if (!read) return undefined

  return {
    memberId: read.memberId,
    access: {
      status: read.status,
      assignments: read.accesses.map(({ roleKey, path, isActive }) => ({
        roleKey,
        reach: { kind: 'unit', path, isActive },
      })),
      roles,
    },
  }
}
