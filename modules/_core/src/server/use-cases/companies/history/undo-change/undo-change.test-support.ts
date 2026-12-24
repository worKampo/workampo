import { expect } from 'vitest'
import { shardUnits } from '../../units/units.shard.test-support'
import type { Company, Person, UnitRow } from '../../units/units.test-support'
import { type Entry, entriesOf, northwind, patchUnit } from '../history.test-support'
import { type HistoryItem, historyCall } from '../list-history/list-history.test-support'

// Ticket #662, undoing a change: what its tests share.

type Change = { id: string; action: string }
export type Saved = UnitRow & { changes: Change[] }
type Actor = { type: 'person'; userId: string; name: string | null; state: string }
type Undoes = { id: string; actor: Actor } | null
export type Item = HistoryItem & { undoes: Undoes }
export type EntryRecord = Item & { canUndo: boolean }
// What the shard keeps of an entry, with the column this ticket adds.
type StoredEntry = Entry & { undoes_id: string | null }
export type Who = { person: { token: string }; company: Company }

export const SUPERSEDED = { status: 409, code: 'companies.change_superseded' }
export const NOT_UNDOABLE = { status: 409, code: 'companies.change_not_undoable' }
export const NOT_FOUND = { status: 404, code: 'companies.not_found' }

export const caller = ({ person, company }: Who) => ({ token: person.token, slug: company.slug })
export const undo = (who: Who, id: string) =>
  historyCall(caller(who), { method: 'POST', path: `/${id}/undo` })

export async function undone(who: Who, id: string) {
  const response = await undo(who, id)
  expect(response.status).toBe(200)

  return (await response.json<{ id: string }>()).id
}

export async function record(who: Who, id: string) {
  const response = await historyCall(caller(who), { path: `/${id}` })
  expect(response.status).toBe(200)

  return response.json<EntryRecord>()
}

export type Edit = { id: string; name?: string; kind?: string }

export async function save(who: Who, { id, ...body }: Edit) {
  const response = await patchUnit({ token: who.person.token, company: who.company, id }, { body })
  expect(response.status).toBe(200)

  return response.json<Saved>()
}

// The id of the only change a save wrote.
export async function change(who: Who, edit: Edit) {
  const { changes } = await save(who, edit)
  expect(changes).toHaveLength(1)

  return (changes[0] as Change).id
}

export async function unitOf(company: Company, unitId: string) {
  const unit = (await shardUnits(company)).find((row) => row.id === unitId)
  if (!unit) throw new Error('no such unit')

  return unit
}

export async function stored(company: Company, id: string) {
  const entry = (await entriesOf(company.id)).find((row) => row.id === id)
  if (!entry) throw new Error('no such entry')

  return entry as StoredEntry
}

// Ana (owner) and Luis (admin of the whole company), each as who calls.
export async function example() {
  const base = await northwind()

  return {
    ...base,
    ana: { person: base.owner, company: base.company },
    asLuis: { person: base.luis, company: base.company },
  }
}

export const personIn = (company: Company, person: Person) => ({ person, company })
