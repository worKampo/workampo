import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { stepOf } from '#domain/companies/platform-settings/setting-history/setting-history'
import { settingHistoryRepo } from '../../../_repo/platform-settings/setting-history.d1.repo'
import { settingsListRepo } from '../../../_repo/platform-settings/settings-list.d1.repo'
import { CompaniesError } from '../../../errors'
import { DECLARED, figureOf, settingView } from '../_shared/setting-view'

// As many entries as the other records of the backoffice show.
const HISTORY_MAX = 50

// A setting with the general figure and what was done with it. `id`: of an exception, or the key of a general one.
export async function settingRecord(env: GlobalDbEnv, id: string) {
  const repo = settingsListRepo(env, DECLARED)
  const row = await repo.find(id)
  if (!row) throw new CompaniesError('companies.not_found')
  const [general, history] = await Promise.all([
    repo.find(row.key),
    settingHistoryRepo(env).of(row, HISTORY_MAX),
  ])

  return {
    ...settingView(row),
    general: figureOf(general?.value ?? null),
    history: history.map(({ id: entryId, at, by, reason, ...entry }) => ({
      id: entryId,
      at,
      by,
      reason,
      step: stepOf(entry),
    })),
  }
}
