import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { invitationCase } from '../_shared/invitation-case.logic'
import { invitedAccessViews } from '../_shared/invited-access.logic'

// What the page of an invitation shows. Opening never accepts. Built field by field: the page is public, so it says
// the name of who invited, never their email, and no id.
export async function openLink(
  env: GlobalDbEnv,
  { token, userId }: { token: string; userId: string | null },
) {
  const found = await invitationCase(env, { token, userId, now: new Date() })

  switch (found.kind) {
    case 'broken':
    case 'invalid':
      return { state: found.kind }
    case 'expired':
      return {
        state: found.kind,
        companyName: found.company.name,
        invitedBy: found.invitedBy,
        expiresAt: found.expiresAt,
      }
    case 'other_email':
      return {
        state: found.kind,
        companyName: found.company.name,
        invitedBy: found.invitedBy,
        email: found.email,
      }
    case 'member':
      return { state: found.kind, companyName: found.company.name, slug: found.company.slug }
    case 'open': {
      const { company, invitation, invitedBy, person } = found

      return {
        state: found.kind,
        companyName: company.name,
        invitedBy,
        email: invitation.email,
        expiresAt: invitation.expiresAt,
        accesses: await invitedAccessViews(env, { company, accesses: invitation.accesses }),
        // Whether the person invited has a session, and if so whether their name is still missing.
        hasSession: person !== undefined,
        needsName: person !== undefined && !person.name,
      }
    }
  }
}
