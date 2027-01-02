import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { fits } from '#domain/_shared/platform-setting/platform-setting'
import type { ViewTable } from '#domain/companies/views/saved-view/saved-view'
import { viewRepo } from '../../_repo/view.d1.repo'
import { viewsLimit } from '../views.limit'
import { type Company, ownerOf } from '../views.owner'

// The caller's views of a table, the one they used last and whether they can save no more.
export async function listViews(
  env: GlobalDbEnv,
  { company, userId, table }: { company: Company; userId: string; table: ViewTable },
) {
  const [max, { items, last }] = await Promise.all([
    viewsLimit(env, { company, userId }),
    viewRepo(env, company.shardId).then((repo) => repo.list(ownerOf(company), table)),
  ])

  return { items, last, full: !fits({ used: items.length, max }) }
}
