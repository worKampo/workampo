import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { ViewTable } from '#domain/companies/views/saved-view/saved-view'
import { viewRepo } from '../../_repo/view.d1.repo'
import { type Company, ownerOf } from '../views.owner'

// The caller's views of a table, the one they used last and whether they can save no more. The number allowed is never
// told (AGENTS.md, «No entra»).
export async function listViews(
  env: GlobalDbEnv,
  { company, table, cap }: { company: Company; table: ViewTable; cap: number },
) {
  const { items, last } = await (await viewRepo(env, company.shardId)).list(ownerOf(company), table)

  return { items, last, full: items.length >= cap }
}
