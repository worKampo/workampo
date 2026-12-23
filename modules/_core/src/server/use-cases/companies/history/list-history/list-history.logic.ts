import type { CursorPage } from '@workampo/protocol/cursor-query'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { encodeCursor } from '@workampo/server/http/cursor-query'
import { historySources } from '#domain/companies/history/history-sources/history-sources'
import { holdsAnywhere, type MemberAccess } from '#domain/companies/permissions/can/can'
import { coreModule } from '../../../../../../module'
import { historyRepo } from '../../_repo/history/history.d1.repo'
import { supportHistoryRepo } from '../../_repo/history/support-history.d1.repo'
import { CompaniesError } from '../../errors'
import type { CompanyVariables } from '../../require-member.middleware'
import {
  type Entry,
  entryView,
  type HistoryEntry,
  type HistoryPerson,
  type Names,
  unitIdsOf,
  userIdsOf,
} from './list-history.entries.logic'
import type { HistoryQuery } from './list-history.query'

type Company = CompanyVariables['company']

// The whole company's history or none of it: the action is the company's, so it needs an access on the root.
export function requireHistory(access: MemberAccess): void {
  if (!holdsAnywhere(access, coreModule.actions['core.history.view']))
    throw new CompaniesError('companies.forbidden')
}

// A page of the company's history: its own entries and support's, merged by date.
export async function listHistory(
  env: GlobalDbEnv,
  { company, query }: { company: Company; query: HistoryQuery },
): Promise<CursorPage<HistoryEntry>> {
  const { tenantId } = company
  const { pageSize, descending, cursor, filters } = query
  const sources = historySources(filters, { companyId: tenantId })
  // One more than the page: it says whether anything is left.
  const page = { tenantId, descending, after: cursor, limit: pageSize + 1 }
  const [own, support] = await Promise.all([
    sources.own &&
      (await historyRepo(env, company.shardId)).read({ ...page, filters: sources.own }),
    sources.support && supportHistoryRepo(env).read({ ...page, filters: sources.support }),
  ])

  const found = [
    ...(own?.entries ?? []),
    ...(support ?? []).map((entry): Entry => ({ ...entry, actorId: null })),
  ].sort((a, b) => (descending ? compare(b, a) : compare(a, b)))
  const entries = found.slice(0, pageSize)
  const last = entries.at(-1)
  const names = await namesOf(env, { company, entries, touched: own?.units, people: own?.people })

  return {
    items: entries.map((entry) => entryView(entry, names)),
    nextCursor:
      last && found.length > pageSize
        ? encodeCursor({ at: last.createdAt, id: last.id, since: filters.from })
        : null,
  }
}

// As SQLite compares them: by code unit, never by language.
function compare(a: Entry, b: Entry): number {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1
  return a.id < b.id ? -1 : 1
}

type OwnRead = Awaited<ReturnType<Awaited<ReturnType<typeof historyRepo>>['read']>>

async function namesOf(
  env: GlobalDbEnv,
  {
    company,
    entries,
    touched = [],
    people = [],
  }: {
    company: Company
    entries: readonly Entry[]
    touched?: OwnRead['units'] | undefined
    people?: OwnRead['people'] | undefined
  },
): Promise<Names> {
  const { tenantId } = company
  const named = (unit: { id: string; name: string | null }) => ({
    id: unit.id,
    name: unit.id === tenantId ? (unit.name ?? company.name) : unit.name,
  })
  const inEntry = new Map(touched.map((unit) => [`${unit.eventId} ${unit.id}`, named(unit)]))
  const lostUnits = [
    ...new Set(
      entries.flatMap((entry) =>
        unitIdsOf(entry).filter((id) => id !== tenantId && !inEntry.has(`${entry.id} ${id}`)),
      ),
    ),
  ]
  // Only a page that names someone else, or a unit no entry touched, asks again.
  const [persons, units] = await Promise.all([
    personsOf(env, { company, entries, people }),
    lostUnits.length > 0
      ? (await historyRepo(env, company.shardId)).unitNames({ tenantId, ids: lostUnits })
      : [],
  ])
  const today = new Map(units.map((unit) => [unit.id, named(unit)]))

  return {
    person: (userId) => persons.get(userId) ?? { userId, name: null, state: 'deleted' },
    unit: (entryId, id) =>
      inEntry.get(`${entryId} ${id}`) ?? today.get(id) ?? named({ id, name: null }),
    touched: (entryId) =>
      touched
        .filter((unit) => unit.eventId === entryId && unit.isDirect === 1)
        .map((unit) => ({ ...named(unit), isRoot: unit.id === tenantId })),
    company: { id: tenantId, name: company.name },
  }
}

// Each person as the company has them; those who left, or are being removed, as their account does.
async function personsOf(
  env: GlobalDbEnv,
  {
    company,
    entries,
    people,
  }: { company: Company; entries: readonly Entry[]; people: OwnRead['people'] },
): Promise<Map<string, HistoryPerson>> {
  const persons = new Map<string, HistoryPerson>()
  const addMembers = (members: OwnRead['people']) => {
    for (const { userId, name, status } of members)
      if (status !== 'leaving') persons.set(userId, { userId, name, state: 'member' })
  }
  const missingIn = (named: readonly Entry[]) =>
    [...new Set(named.flatMap(userIdsOf))].filter((id) => !persons.has(id))
  addMembers(people)

  // The company's own entries came with their people; support's, from the other database, did not.
  const bySupport = missingIn(entries.filter((entry) => entry.actorId === null))
  if (bySupport.length > 0) {
    const { tenantId, shardId } = company
    addMembers(await (await historyRepo(env, shardId)).members({ tenantId, userIds: bySupport }))
  }
  const gone = missingIn(entries)
  if (gone.length > 0)
    for (const { userId, name } of await supportHistoryRepo(env).accounts(gone))
      persons.set(userId, { userId, name, state: 'left' })

  return persons
}
