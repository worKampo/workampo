import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { invitationExpiry } from '#domain/companies/invitations/invitation-expiry/invitation-expiry'
import type { AuditActor } from '../../../_shared/_repo/audit-event.d1.repo'
import {
  type ChangeLimit,
  countChange,
} from '../../../_shared/rate-limit/company-change/company-change'
import { CompaniesError } from '../../errors'
import { newInvitationToken } from '../_shared/invitation-link.logic'
import type { InvitationReader } from '../_shared/invitation-view.logic'
import { invitationToChange, openInvitation } from '../_shared/open-invitation.logic'

// A new link for an open invitation, expired or not, with all its days again; the old one stops working. Not twice
// within the window of the limits; the first renewal after inviting never waits.
export async function renewInvitation(
  env: GlobalDbEnv,
  {
    reader,
    by,
    limit,
    id,
  }: {
    reader: InvitationReader
    by: AuditActor
    limit: ChangeLimit
    id: string
  },
) {
  const { tenantId } = reader.company
  const { repo, row, accesses, above } = await invitationToChange(env, { reader, id })
  const now = new Date()
  const renewedBefore = new Date(now.getTime() - limit.windowSeconds * 1000).toISOString()
  if (row.renewedAt !== null && row.renewedAt > renewedBefore)
    throw new CompaniesError('companies.invitation_renewed_recently')
  await countChange(env, { tenantId, area: 'invitations', limit })
  const renewed = await repo.renew(
    { tenantId, id, accesses, above, by, at: now.toISOString() },
    { token: newInvitationToken(tenantId), expiresAt: invitationExpiry(now), renewedBefore },
  )
  // Cancelled or accepted meanwhile, the read answers its 404; still open, someone else renewed it just before.
  const { view } = await openInvitation(env, { reader, id })
  if (!renewed) throw new CompaniesError('companies.invitation_renewed_recently')

  return view
}
