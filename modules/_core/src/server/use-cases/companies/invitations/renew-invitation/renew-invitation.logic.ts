import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { fits } from '#domain/_shared/platform-setting/platform-setting'
import { invitationExpiry } from '#domain/companies/invitations/invitation-expiry/invitation-expiry'
import type { AuditActor } from '../../../_shared/_repo/audit-event.d1.repo'
import type { ChangeLimit } from '../../../_shared/rate-limit/company-change/company-change'
import { maxPeopleOf, peopleUsage } from '../../_shared/company-usage'
import { CompaniesError } from '../../errors'
import { newInvitationToken } from '../_shared/invitation-link.logic'
import type { InvitationReader } from '../_shared/invitation-view.logic'
import { changeInvitation, openInvitation } from '../_shared/open-invitation.logic'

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
  const now = new Date()
  const renewedBefore = new Date(now.getTime() - limit.windowSeconds * 1000).toISOString()
  const maxPeople = await maxPeopleOf(env, tenantId)
  await changeInvitation(env, {
    reader,
    id,
    area: 'invitations',
    limit,
    check: async ({ renewedAt, expiresAt }) => {
      if (renewedAt !== null && renewedAt > renewedBefore)
        throw new CompaniesError('companies.invitation_renewed_recently')
      // Expired it takes no place; renewed it takes one again (#827).
      if (
        expiresAt <= now.toISOString() &&
        !fits(await peopleUsage(env, { company: reader.company, at: now }))
      )
        throw new CompaniesError('companies.people_limit', { fields: { left: '0' } })
    },
    write: ({ repo, accesses, above }) =>
      repo.renew(
        { tenantId, id, accesses, above, by, at: now.toISOString() },
        {
          token: newInvitationToken(tenantId),
          expiresAt: invitationExpiry(now),
          renewedBefore,
          maxPeople,
        },
      ),
  })

  return (await openInvitation(env, { reader, ref: { by: 'id', value: id } })).view
}
