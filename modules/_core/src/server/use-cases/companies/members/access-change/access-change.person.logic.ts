import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { holdsAnywhere } from '#domain/companies/permissions/can/can'
import { coreModule } from '#module'
import { accessTargetRepo } from '../../_repo/members/access-target.d1.repo'
import { CompaniesError } from '../../errors'
import type { Caller } from './access-change.logic'

// The member behind the person a request names. Whoever manages people nowhere gets the same 403 whatever they ask
// (#103), before anything is read; someone who is not in the company is not found.
export async function memberToChange(
  env: GlobalDbEnv,
  {
    company,
    personId,
    action = 'core.members.invite',
  }: { company: Caller; personId: string; action?: 'core.members.invite' | 'core.members.remove' },
): Promise<string> {
  if (!holdsAnywhere(company.permissions, coreModule.actions[action]))
    throw new CompaniesError('companies.forbidden')
  const { tenantId, shardId } = company.company
  const memberId = await (await accessTargetRepo(env, shardId)).memberId({
    tenantId,
    userId: personId,
  })
  if (memberId === undefined) throw new CompaniesError('companies.not_found')

  return memberId
}
