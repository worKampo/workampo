import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { normalizeEmail } from '#domain/access/sign-in/email/email'
import { isInvitationExpired } from '#domain/companies/invitations/invitation-expiry/invitation-expiry'
import { invitationLinkRepo } from '../../_repo/invitations/invitation-link.d1.repo'
import { invitedPersonRepo } from '../../_repo/invitations/invited-person.d1.repo'
import { companyOfToken } from './invitation-link.logic'

// Which case a link is in for whoever brings it. Opening it and accepting it ask here, so what the page says and what
// accepting does cannot drift.
//
// - `broken`: cut short, made up, or of a company nobody can enter. It names no company.
// - `invalid`: complete, but used, cancelled, renewed or with none of its units on. It names none either.
// - `other_email`: it works, for another person.
// - `member`: the caller is already in, whether the link still works or not.
export async function invitationCase(
  env: GlobalDbEnv,
  { token, userId, now }: { token: string; userId: string | null; now: Date },
) {
  const tenantId = companyOfToken(token)
  const people = invitedPersonRepo(env)
  const company = tenantId ? await people.company(tenantId) : undefined
  if (!company) return { kind: 'broken' as const }

  const repo = await invitationLinkRepo(env, company.shardId)
  const [found, global] = await Promise.all([
    repo.find({ tenantId: company.tenantId, token, userId }),
    userId ? people.person({ tenantId: company.tenantId, userId }) : undefined,
  ])
  const { invitation, invitedBy, member } = found
  const person = global?.person
  const isExpired = invitation !== undefined && isInvitationExpired(invitation.expiresAt, now)
  const works = invitation !== undefined && !isExpired && invitation.accesses.length > 0

  if (works && person && normalizeEmail(person.email) !== invitation.email)
    return { kind: 'other_email' as const, company, invitedBy, email: invitation.email }
  if (member && person) {
    if (member.status !== 'active') return { kind: 'invalid' as const }
    // An acceptance cut between the two databases: the person pressed the button, so what was missing is finished. Its
    // row may be missing, or still be the one of an earlier member whose removal never ended.
    if (global.memberId !== member.id)
      await people.addMembership({
        memberId: member.id,
        tenantId: company.tenantId,
        userId: person.userId,
        mainRole: member.mainRole,
        at: now.toISOString(),
      })

    return { kind: 'member' as const, company }
  }
  if (invitation && isExpired)
    return { kind: 'expired' as const, company, invitedBy, expiresAt: invitation.expiresAt }
  if (!works) return { kind: 'invalid' as const }

  return { kind: 'open' as const, company, invitation, invitedBy, person }
}

export type InvitationCase = Awaited<ReturnType<typeof invitationCase>>
