import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { checkMemberLeaving } from '#domain/companies/permissions/member-removal/member-removal'
import type { Caller } from '../access-change/access-change.logic'
import { finishNow, startRemoval } from '../remove-member/remove-member.logic'

// Whoever calls leaves the company (#768): the removal of #414 with a rule of its own. It does not spend the company's
// removals, so nobody is kept in because many were removed.
export async function leaveCompany(env: GlobalDbEnv, company: Caller) {
  const { memberId } = company.company
  await startRemoval(env, {
    company,
    memberId,
    // A half-created company has no owner yet: only who created it is in, and will be.
    check: ({ isOwner, hasOwner }) => checkMemberLeaving({ isOwner: isOwner || !hasOwner }),
    isCounted: false,
    // Never the 404, which tells whoever leaves that they are already out.
    interrupted: 'companies.leaving_interrupted',
  })
  await finishNow(env, { company, memberId })
}
