import { areaOf, SUPPORT } from '#domain/companies/history/_shared/history-list'
import type { HistoryRow } from '../../_repo/history/history-page.d1.repo'

// An entry as read: the actor is null when support did it, whose person never leaves DB_GLOBAL. `undoes` is the entry it
// undid and who had made it, which support's never have.
export type Entry = HistoryRow & {
  actorId: string | null
  undoes?: { id: string; actorId: string } | null
}

// The oldest first, as SQLite compares them: by code unit, never by language.
export function byDate(a: Entry, b: Entry): number {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1
  return a.id < b.id ? -1 : 1
}

// `left` is out of the company, and `deleted` has no account any more, so no name. `invited` has no user yet: its id is
// the invitation's and its name, the email.
export type HistoryPerson = {
  userId: string
  name: string | null
  state: 'member' | 'invited' | 'left' | 'deleted'
}

// The root is the whole company, which a reader says in its own words.
export type HistoryUnit = { id: string; name: string | null; isRoot: boolean }

// How to name what an entry holds by id.
export type Names = {
  person: (userId: string) => HistoryPerson
  // The unit's name in that entry; the root's is the company's.
  unit: (entryId: string, unitId: string) => HistoryUnit
  // The units the entry touches, without those above them, the outermost first.
  touched: (entryId: string) => HistoryUnit[]
  company: { id: string; name: string }
}

export type HistoryEntry = ReturnType<typeof entryView>

// Built field by field: the id of the request and whatever is added to the row stay in.
export function entryView(entry: Entry, names: Names) {
  const { id, createdAt, action, actorId, undoes } = entry
  const value = (type: string, held: string | null) => {
    if (held === null) return null
    if (type === 'person') return names.person(held)
    return type === 'unit' ? names.unit(id, held) : held
  }

  return {
    id,
    createdAt,
    action,
    area: actorId === null ? SUPPORT : areaOf(action),
    actor:
      actorId === null
        ? { type: 'support' as const }
        : { type: 'person' as const, ...names.person(actorId) },
    target: targetView(entry, names),
    changes: entry.changes.map(({ field, type, before, after }) => ({
      field,
      type,
      before: value(type, before),
      after: value(type, after),
    })),
    consequences: entry.consequences.map(({ userId, effect, roleKey }) => ({
      person: names.person(userId),
      effect,
      roleKey,
    })),
    units: touchedView(entry, names),
    undoes: undoes
      ? { id: undoes.id, actor: { type: 'person' as const, ...names.person(undoes.actorId) } }
      : null,
  }
}

function targetView({ id, targetType, targetId }: Entry, names: Names) {
  if (targetType === 'member') return { type: targetType, ...names.person(targetId) }
  if (targetType === 'unit') return { type: targetType, ...names.unit(id, targetId) }
  return { type: targetType, ...names.company }
}

// The unit the entry is about goes first.
function touchedView({ id, targetId }: Entry, names: Names): HistoryUnit[] {
  return names.touched(id).sort((a, b) => Number(b.id === targetId) - Number(a.id === targetId))
}

// Every person an entry names, by user id.
export const userIdsOf = (entry: Entry): string[] => [
  ...(entry.actorId === null ? [] : [entry.actorId]),
  ...(entry.undoes ? [entry.undoes.actorId] : []),
  ...(entry.targetType === 'member' ? [entry.targetId] : []),
  ...entry.consequences.map(({ userId }) => userId),
  ...valuesOf(entry, 'person'),
]

// Every unit an entry names by itself, touched or not.
export const unitIdsOf = (entry: Entry): string[] => [
  ...(entry.targetType === 'unit' ? [entry.targetId] : []),
  ...valuesOf(entry, 'unit'),
]

const valuesOf = (entry: Entry, type: string): string[] =>
  entry.changes
    .filter((change) => change.type === type)
    .flatMap(({ before, after }) => [before, after])
    .filter((value) => value !== null)
