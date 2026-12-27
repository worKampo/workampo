import { newId } from '@workampo/server/crypto/uuid'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import {
  type ChangeLimit,
  countChange,
} from '../../../_shared/rate-limit/company-change/company-change'
import { invitationAcceptanceRepo } from '../../_repo/invitations/invitation-acceptance.d1.repo'
import { invitedPersonRepo } from '../../_repo/invitations/invited-person.d1.repo'
import { CompaniesError } from '../../errors'
import { type InvitationCase, invitationCase } from '../_shared/invitation-case.logic'
import { invitedAccessViews } from '../_shared/invited-access.logic'

// What changed between the read and the write (renewed, cancelled, a unit moved, a second press) is read once more.
const ATTEMPTS = 2

const REFUSED = {
  broken: 'companies.not_found',
  invalid: 'companies.invitation_invalid',
  expired: 'companies.invitation_expired',
  other_email: 'companies.invitation_other_email',
} as const satisfies Partial<Record<InvitationCase['kind'], string>>

// The person invited enters the company with the accesses of the invitation. Repeating it is not an error: who is
// already in gets the same answer, with no accesses to announce. The shard goes first and DB_GLOBAL follows; if it is
// cut in between, `invitationCase` finishes it the next time the link is opened or accepted.
export async function acceptInvitation(
  env: GlobalDbEnv,
  {
    token,
    userId,
    requestId,
    limit,
  }: { token: string; userId: string; requestId: string; limit: ChangeLimit },
) {
  const now = new Date()
  const at = now.toISOString()
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const found = await invitationCase(env, { token, userId, now })
    if (found.kind === 'member') return { company: found.company, accesses: [] }
    if (found.kind !== 'open') throw new CompaniesError(REFUSED[found.kind])
    const { company, invitation, person } = found
    if (!person?.name) throw new CompaniesError('companies.user_name_required')

    const { tenantId } = company
    const { accesses } = invitation
    const memberId = newId(now)
    if (attempt === 0) await countChange(env, { tenantId, area: 'invitation_accepts', limit })
    const repo = await invitationAcceptanceRepo(env, company.shardId)
    const isIn = await repo.accept({
      tenantId,
      invitationId: invitation.id,
      token,
      accesses,
      memberId,
      person,
      by: { userId, requestId },
      at,
    })
    if (!isIn) continue

    await invitedPersonRepo(env).addMembership({
      memberId,
      tenantId,
      userId,
      // The role on the whole company, if any: the root's id is the company's.
      mainRole: accesses.find(({ unitId }) => unitId === tenantId)?.roleKey ?? null,
      at,
    })

    return { company, accesses: await invitedAccessViews(env, { company, accesses }) }
  }
  throw new CompaniesError('companies.invitation_invalid')
}
