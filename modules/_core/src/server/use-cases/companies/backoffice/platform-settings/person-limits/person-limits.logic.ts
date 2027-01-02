import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { ownedCompaniesRepo } from '../../../_repo/owned-companies.d1.repo'
import { settingChangeRepo } from '../../../_repo/platform-settings/setting-change.d1.repo'
import { CompaniesError } from '../../../errors'
import { limitUses } from '../_shared/limit-uses'

// What a person uses of each of their own limits.
export async function personLimits(env: GlobalDbEnv, userId: string) {
  const owner = { tenantId: null, userId }
  if (!(await settingChangeRepo(env).targetExists(owner)))
    throw new CompaniesError('companies.not_found')
  const [row] = await ownedCompaniesRepo(env).counts([userId])

  return { items: await limitUses(env, { owner, used: { 'core.max-owned': row?.owned ?? 0 } }) }
}
