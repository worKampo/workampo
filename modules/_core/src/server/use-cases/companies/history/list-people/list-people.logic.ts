import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { historyPeopleRepo } from '../../_repo/history/history-people.d1.repo'
import { supportHistoryRepo } from '../../_repo/history/support-history.d1.repo'
import type { CompanyVariables } from '../../require-member.middleware'

export type NamedPerson = {
  userId: string
  name: string | null
  state: 'member' | 'invited' | 'left'
  // They did a change, or a change is about them: what the filters «Quién lo hizo» and «Sobre» offer.
  isActor: boolean
  isTarget: boolean
}

// The people the company's own entries name, of any date, by name; who is only invited, by their email. A deleted account has no name to offer; what support
// did is in the other database and never brings who it was.
export async function listPeople(
  env: GlobalDbEnv,
  { tenantId, shardId }: CompanyVariables['company'],
): Promise<NamedPerson[]> {
  const { actors, targets, members, invited } = await (await historyPeopleRepo(env, shardId)).named(
    tenantId,
  )
  const isActor = new Set(actors.map(({ userId }) => userId))
  const isTarget = new Set(targets.map(({ userId }) => userId))
  const people = new Map<string, NamedPerson>()
  const add = (person: Pick<NamedPerson, 'userId' | 'name' | 'state'>) =>
    people.set(person.userId, {
      ...person,
      isActor: isActor.has(person.userId),
      isTarget: isTarget.has(person.userId),
    })
  for (const { userId, name, status } of members)
    if (status !== 'leaving') add({ userId, name, state: 'member' })
  for (const { id, email } of invited) add({ userId: id, name: email, state: 'invited' })

  const gone = [...new Set([...isActor, ...isTarget])].filter((id) => !people.has(id))
  if (gone.length > 0)
    for (const { userId, name } of await supportHistoryRepo(env).accounts(gone))
      add({ userId, name, state: 'left' })

  return [...people.values()].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'es'))
}
