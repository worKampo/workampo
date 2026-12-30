import type { ListQuery } from '@workampo/protocol/list-query'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { branchesOf, type MemberPermissions } from '#domain/companies/permissions/can/can'
import { isRootPath } from '#domain/companies/units/unit-tree/unit-tree'
import { coreModule } from '#module'
import { membersListRepo } from '../../_repo/members/members-list.d1.repo'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'

type Company = CompanyVariables['company']

// The people of the company, and those with an open invitation, as the caller may see them: with the accesses inside the
// caller's branches and, of the others, only whether there is any. Whoever sees the whole company sees also who has no
// active access.
export async function listMembers(
  env: GlobalDbEnv,
  {
    company,
    permissions,
    query,
  }: { company: Company; permissions: MemberPermissions; query: ListQuery },
) {
  const { tenantId, shardId } = company
  const branches = branchesOf(permissions, coreModule.actions['core.members.view'])
  if (branches.length === 0) throw new CompaniesError('companies.forbidden')
  const everyone = branches.some(isRootPath)
  const { rows, total, byRole, byState } = await (await membersListRepo(env, shardId)).page({
    tenantId,
    branches,
    everyone,
    query,
  })

  return {
    members: rows.map((row) => {
      const { id, state, name, email, avatarKey, roleKey, unitId, unitName, held } = row
      const isInvited = state === 'invited'
      const isRoot = unitId === tenantId
      const unit = { id: unitId, name: isRoot ? company.name : unitName, isRoot }

      return {
        id,
        type: isInvited ? ('invitation' as const) : ('member' as const),
        userId: isInvited ? null : id,
        name,
        email,
        avatarKey,
        status: state,
        access: roleKey === null ? null : { roleKey, unit },
        accesses: held ?? 0,
        // Only that there is one outside the caller's branches (#414).
        hasAccessOutside: row.hasOutside === 1,
        invitation: isInvited ? invitationOf(row) : null,
      }
    }),
    total,
    byRole,
    byState,
  }
}

function invitationOf({
  altKey,
  expiresAt,
  invitedBy,
  inviterName,
}: {
  altKey: string | null
  expiresAt: string | null
  invitedBy: string | null
  inviterName: string | null
}) {
  const inviter = invitedBy !== null && inviterName !== null

  return {
    altKey,
    expiresAt,
    invitedBy: inviter ? { userId: invitedBy, name: inviterName } : null,
  }
}
