import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { branchesOf } from '#domain/companies/permissions/can/can'
import { coreLimits, coreModule } from '#module'
import type { ChangeLimit } from '../../../_shared/rate-limit/company-change/company-change'
import { windowStart } from '../../../_shared/rate-limit/window/window'
import { invitationCreationRepo } from '../../_repo/invitations/invitation-creation.d1.repo'
import { peopleUsage } from '../../_shared/company-usage'
import { withCompanyRequest } from '../../_shared/limit-request'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'
import { MAX_ITEMS } from '../create-invitations/create-invitations.max-items'

// How many people can be invited: at once, by the company in a period, and those left of it now; and the people the
// company has, of those it may have, with what was asked for. Only for whoever may
// invite somewhere, so the form warns before sending; the creation decides on its own.
export async function readInvitationLimit(
  env: GlobalDbEnv,
  {
    company,
    permissions,
    userId,
    limit: { perCompany, windowSeconds },
  }: CompanyVariables & { userId: string; limit: ChangeLimit },
) {
  if (branchesOf(permissions, coreModule.actions['core.members.invite']).length === 0)
    throw new CompaniesError('companies.forbidden')
  const { tenantId, shardId } = company
  const now = new Date()
  const { countSince } = await invitationCreationRepo(env, shardId)
  const invited = await countSince({
    tenantId,
    since: windowStart(now, windowSeconds).toISOString(),
  })

  return {
    perRequest: MAX_ITEMS,
    perCompany,
    windowSeconds,
    remaining: Math.max(0, perCompany - invited),
    people: await withCompanyRequest(env, {
      usage: await peopleUsage(env, { company, at: now }),
      key: coreLimits['core.max-people'].key,
      company,
      permissions,
      userId,
    }),
  }
}
