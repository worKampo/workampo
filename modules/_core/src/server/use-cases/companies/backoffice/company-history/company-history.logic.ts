import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { settingIn } from '#domain/companies/platform-settings/setting-history/setting-history'
import { allCompaniesRepo } from '../../_repo/all-companies.d1.repo'
import { historyRepo } from '../../_repo/history/history.d1.repo'
import { supportHistoryRepo } from '../../_repo/history/support-history.d1.repo'
import { CompaniesError } from '../../errors'
import { byDate, type Entry, entryView } from '../../history/_shared/history-entry.logic'
import { namesOf } from '../../history/_shared/history-names.logic'

// As many entries as the other records of the backoffice show.
const HISTORY_MAX = 50

const EVERYTHING = {
  from: new Date(0).toISOString(),
  to: null,
  areas: [],
  actions: [],
  actorIds: [],
  targetIds: [],
  unitIds: [],
}

// The last things done in a company, by its people and by support. Of support's it says who it was and why, and the
// changes of its limits: the company is told none of it.
export async function companyHistory(env: GlobalDbEnv, idOrAltKey: string) {
  const found = await allCompaniesRepo(env).find(idOrAltKey)
  if (!found) throw new CompaniesError('companies.not_found')
  const company = { tenantId: found.id, shardId: found.shardId, name: found.name }
  const page = { tenantId: found.id, limit: HISTORY_MAX }
  const [own, support] = await Promise.all([
    historyRepo(env, found.shardId).then((repo) =>
      repo.read({ ...page, filters: EVERYTHING, descending: true, after: null }),
    ),
    supportHistoryRepo(env).latestForStaff(page),
  ])
  const staff = new Map(support.map(({ id, by, reason }) => [id, { by, reason }]))
  const entries = [
    ...own.entries,
    ...support.map(
      ({ by: _by, reason: _reason, ...entry }): Entry => ({ ...entry, actorId: null }),
    ),
  ]
    .sort((a, b) => byDate(b, a))
    .slice(0, HISTORY_MAX)
  const names = await namesOf(env, {
    company,
    entries,
    touched: own.units,
    people: own.people,
  })

  return {
    items: entries.map((entry) => ({
      ...entryView(entry, names),
      staff: staff.get(entry.id) ?? null,
      setting: settingIn(entry),
    })),
  }
}
