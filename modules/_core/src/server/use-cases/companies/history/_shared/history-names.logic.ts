import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { historyRepo } from '../../_repo/history/history.d1.repo'
import { supportHistoryRepo } from '../../_repo/history/support-history.d1.repo'
import type { CompanyVariables } from '../../require-member.middleware'
import {
  type Entry,
  type HistoryPerson,
  type Names,
  unitIdsOf,
  userIdsOf,
} from './history-entry.logic'

type Company = Pick<CompanyVariables['company'], 'tenantId' | 'shardId' | 'name'>
type OwnRead = Awaited<ReturnType<Awaited<ReturnType<typeof historyRepo>>['read']>>

// How to name what the entries hold: what came with them from the shard, and what they name besides.
export async function namesOf(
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
    isRoot: unit.id === tenantId,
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
        .sort(outermostFirst)
        .map(named),
    company: { id: tenantId, name: company.name },
  }
}

type Touched = OwnRead['units'][number]

// «Finanzas» before «Almacén Norte», which is inside «Sede Norte»; then by name. One no longer in the tree goes last.
const outermostFirst = (a: Touched, b: Touched) =>
  Number(a.depth === null) - Number(b.depth === null) ||
  (a.depth ?? 0) - (b.depth ?? 0) ||
  (a.name ?? '').localeCompare(b.name ?? '', 'es')

// Each person as the company has them; those only invited, by their email; those who left, or are being removed, as
// their account does.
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
  if (gone.length > 0) {
    const [accounts, invited] = await Promise.all([
      supportHistoryRepo(env).accounts(gone),
      (await historyRepo(env, company.shardId)).invited({ tenantId: company.tenantId, ids: gone }),
    ])
    for (const { userId, name } of accounts) persons.set(userId, { userId, name, state: 'left' })
    for (const { id, email } of invited)
      persons.set(id, { userId: id, name: email, state: 'invited' })
  }

  return persons
}
