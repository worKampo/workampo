import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { unitPaths } from '#domain/companies/history/unit-paths/unit-paths'
import type { MemberPermissions } from '#domain/companies/permissions/can/can'
import { historyRepo } from '../../_repo/history/history.d1.repo'
import { supportHistoryRepo } from '../../_repo/history/support-history.d1.repo'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'
import { type Entry, entryView, type HistoryUnit, type Names } from '../_shared/history-entry.logic'
import { namesOf } from '../_shared/history-names.logic'
import { canUndo } from '../_shared/undoable.logic'

type Company = CompanyVariables['company']

// One entry with the path of each unit it touches and the other entries of its request. An entry that is not there
// and another company's are the same 404. `canUndo` is for whoever reads it, now.
export async function readEntry(
  env: GlobalDbEnv,
  { company, permissions, id }: { company: Company; permissions: MemberPermissions; id: string },
) {
  const { tenantId, shardId } = company
  const own = await (await historyRepo(env, shardId)).entry({ tenantId, id })
  // Support's are few and in another database: asked only for an id the shard does not have.
  const entries: Entry[] =
    own.entries.length > 0
      ? own.entries
      : (await supportHistoryRepo(env).entry({ tenantId, id })).map((entry) => ({
          ...entry,
          actorId: null,
        }))
  const entry = entries.find((found) => found.id === id)
  if (!entry) throw new CompaniesError('companies.not_found')
  const names = await namesOf(env, { company, entries, touched: own.units, people: own.people })

  const view = entryView(entry, names)

  return {
    ...view,
    canUndo: canUndo({ ...entry, permissions, ...own.undo }),
    // One for each of its units, in their order.
    paths: pathsOf(entry, { names, units: view.units, companyId: tenantId, own }),
    sameRequest: entries
      .filter((other) => other.id !== id)
      .map((other) => entryView(other, names))
      .map(({ id, createdAt, action, target, units }) => ({
        id,
        createdAt,
        action,
        target,
        units,
      })),
  }
}

type OwnEntry = Awaited<ReturnType<Awaited<ReturnType<typeof historyRepo>>['entry']>>

// With the names the units had then.
function pathsOf(
  entry: Entry,
  {
    names,
    units,
    companyId,
    own,
  }: { names: Names; units: readonly HistoryUnit[]; companyId: string; own: OwnEntry },
) {
  const paths = unitPaths(
    own.units
      .filter((unit) => unit.eventId === entry.id)
      .map(({ id, isDirect, path }) => ({ id, isDirect: isDirect === 1, path })),
    {
      companyId,
      movedTo: movedTo(entry),
      today: new Map(own.paths.map(({ id, path }) => [id, path])),
    },
  )

  return units.map((unit) => (paths.get(unit.id) ?? []).map((id) => names.unit(entry.id, id)))
}

const movedTo = ({ action, changes }: Entry) =>
  action === 'core.units.moved'
    ? (changes.find(({ field }) => field === 'parent')?.after ?? null)
    : null
