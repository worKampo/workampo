import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { settingIn } from '#domain/companies/platform-settings/setting-history/setting-history'
import { settingChangeRepo } from '../../../_repo/platform-settings/setting-change.d1.repo'
import { settingHistoryRepo } from '../../../_repo/platform-settings/setting-history.d1.repo'
import { CompaniesError } from '../../../errors'

// As many entries as the other records of the backoffice show.
const HISTORY_MAX = 50

// What the team did with a person's own limits. What they have inside a company is in that company's history.
export async function personHistory(env: GlobalDbEnv, userId: string) {
  if (!(await settingChangeRepo(env).targetExists({ tenantId: null, userId })))
    throw new CompaniesError('companies.not_found')
  const entries = await settingHistoryRepo(env).ofPerson(userId, HISTORY_MAX)

  return {
    items: entries.map((entry) => ({
      id: entry.id,
      at: entry.at,
      by: entry.by,
      reason: entry.reason,
      setting: settingIn(entry),
    })),
  }
}
