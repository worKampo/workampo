import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import {
  checkInvitationAccess,
  type InvitationRole,
} from '#domain/companies/invitations/invitation-access/invitation-access'
import { isInvitationExpired } from '#domain/companies/invitations/invitation-expiry/invitation-expiry'
import { branchesOf, can, holdsAnywhere } from '#domain/companies/permissions/can/can'
import { isRootPath } from '#domain/companies/units/unit-tree/unit-tree'
import { coreModule } from '#module'
import { countChange } from '../../../_shared/rate-limit/company-change/company-change'
import { invitationAccessWritesRepo } from '../../_repo/invitations/invitation-access-writes.d1.repo'
import { CompaniesError } from '../../errors'
import {
  type AccessRequest,
  type Caller,
  retried,
} from '../../members/access-change/access-change.logic'
import { refuseSuperseded } from '../../members/access-change/access-change.write.logic'

const INVITE = coreModule.actions['core.members.invite']
const VIEW = coreModule.actions['core.members.view']

type Change = { kind: 'give' | 'change'; roleKey: string } | { kind: 'remove' }

type InvitationAccessRequest = {
  company: Caller
  invitationId: string
  unitId: string
  change: Change
  undoes?: AccessRequest['undoes']
}

type Read = Awaited<ReturnType<Awaited<ReturnType<typeof invitationAccessWritesRepo>>['read']>>

// Gives, changes or removes an access of an open invitation (#692), by the rules of a person's (#413): one per unit, the
// last one stays, and only in the caller's branches and with roles they hold there. Its link stays the same. The entries
// it left in the history: none when the access already was so.
export async function changeInvitationAccess(env: GlobalDbEnv, input: InvitationAccessRequest) {
  const { company: caller, invitationId, unitId, undoes } = input
  // Whoever manages people nowhere gets the same 403 whatever they ask (#103).
  if (!holdsAnywhere(caller.access, INVITE)) throw new CompaniesError('companies.forbidden')
  const { tenantId, shardId } = caller.company
  const repo = await invitationAccessWritesRepo(env, shardId)

  return retried(async (isFirst) => {
    const at = new Date()
    const { unit, held, to } = decide(input, {
      ...(await repo.read({ tenantId, invitationId, unitId })),
      at,
    })
    const current = held?.roleKey ?? null
    if (undoes) await refuseSuperseded(env, { company: caller, current, undoes })
    if (current === to) return []

    if (isFirst) await countChange(env, { tenantId, area: 'accesses', limit: caller.limit })
    const written = await repo.write({
      tenantId,
      invitationId,
      unit,
      from: held ?? null,
      to,
      at: at.toISOString(),
      by: { userId: caller.userId, requestId: caller.requestId },
      undoes,
    })

    return written.length > 0 && written
  })
}

// The rules, on what was read. What the caller may not see is not found before anything else is said of it, except to
// undo: removing the only access they saw took the invitation out of their sight.
function decide(
  { company, unitId, change, undoes }: InvitationAccessRequest,
  { invitation, accesses, unit, at }: Read & { at: Date },
) {
  if (!invitation || !unit || !(undoes || isSeen(company, accesses)))
    throw new CompaniesError('companies.not_found')
  const to = roleLeft(company, { change, unitPath: unit.path })
  // An undo has one answer for whatever happened later.
  const refusal = (code: ConstructorParameters<typeof CompaniesError>[0]) =>
    new CompaniesError(undoes ? 'companies.change_superseded' : code)
  if (invitation.status !== 'pending') throw refusal('companies.invitation_invalid')
  if (isInvitationExpired(invitation.expiresAt, at)) throw refusal('companies.invitation_expired')
  const held = accesses.find((access) => access.unitId === unitId)
  if (!held && (change.kind !== 'give' || !unit.isActive)) throw refusal('companies.not_found')
  const hasAnother = accesses.some((access) => access.unitId !== unitId && access.isUnitActive)
  if (to === null && !hasAnother) throw new CompaniesError('companies.invitation_last_access')

  return { unit, held, to }
}

// As in the list: with an access on their branches, or whoever sees the whole company.
const isSeen = ({ access }: Caller, accesses: Read['accesses']) =>
  branchesOf(access, VIEW).some(isRootPath) ||
  accesses.some(
    ({ unitPath, isUnitActive }) => isUnitActive && can(access, { action: VIEW, unitPath }),
  )

// The role the change leaves on the unit, null for none, if the caller may do it there.
function roleLeft(
  { access }: Caller,
  { change, unitPath }: { change: Change; unitPath: string },
): InvitationRole | null {
  if (change.kind === 'remove') {
    if (!can(access, { action: INVITE, unitPath })) throw new CompaniesError('companies.not_found')
    return null
  }
  const verdict = checkInvitationAccess(access, { roleKey: change.roleKey, unitPath })
  if (!verdict.ok) throw new CompaniesError(verdict.code)

  return verdict.roleKey
}
