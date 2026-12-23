import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { newSession } from '../../creation/create-company/create-company.test-support'
import { addMember, type Company, type Person } from '../../units/units.test-support'
import { deleteAccount, leave, nameAccount, supportPerson } from '../history.people.test-support'
import { entriesOf, northwind, onlyEntry } from '../history.test-support'
import {
  type HistoryItem,
  historyCall,
  insertEntries,
  insertEntry,
  insertSupportEntry,
  minutesAgo,
} from '../list-history/list-history.test-support'

// Ticket #596: `GET /api/t/:slug/history/:id`, one entry with its paths and the others of its request.

type Named = { id: string; name: string | null }
type EntryRecord = HistoryItem & {
  paths: Named[][]
  sameRequest: Pick<HistoryItem, 'id' | 'createdAt' | 'action' | 'target' | 'units'>[]
}
type By = { person: { token: string }; company: Company }

const ask = ({ person, company }: By, id: string) =>
  historyCall({ token: person.token, slug: company.slug }, { path: `/${id}` })

async function record(by: By, id: string) {
  const response = await ask(by, id)
  expect(response.status).toBe(200)

  return response.json<EntryRecord>()
}

const namesOf = (paths: Named[][]) => paths.map((path) => path.map((unit) => unit.name))

describe('the record of an entry', () => {
  it('@id:companies-596-1 a move says from where to where, who gains access and the path it leaves', async () => {
    const { company, tree, units, owner } = await northwind()
    const nora = await addMember(company, {
      name: 'Nora Puig',
      roles: [{ role: 'viewer', unitId: tree.sedeSur.id }],
    })
    expect((await units.move(tree.almacenNorte.id, tree.sedeSur.id)).status).toBe(200)
    const { id } = onlyEntry(await entriesOf(company.id), 'core.units.moved')

    const read = await record({ person: owner, company }, id)

    expect(read.changes).toEqual([
      {
        field: 'parent',
        type: 'unit',
        before: { id: tree.sedeNorte.id, name: 'Sede Norte', isRoot: false },
        after: { id: tree.sedeSur.id, name: 'Sede Sur', isRoot: false },
      },
    ])
    expect(read.consequences).toEqual([
      {
        person: { userId: nora.userId, name: 'Nora Puig', state: 'member' },
        effect: 'gains',
        roleKey: 'viewer',
      },
    ])
    expect(namesOf(read.paths)).toEqual([['Sede Sur', 'Almacén Norte']])
    expect(read.sameRequest).toEqual([])
  })

  it('@id:companies-596-2 an entry with several units brings the path of each, with the names of then', async () => {
    const { company, tree, luis, owner } = await northwind()
    const id = await insertEntry(company, {
      at: minutesAgo(5),
      actorId: luis.userId,
      action: 'core.members.removed',
      target: { type: 'member', id: owner.userId },
      direct: [
        { id: tree.finanzas.id, name: 'Finanzas' },
        { id: tree.almacenNorte.id, name: 'Almacén Norte' },
      ],
      above: [{ id: tree.sedeNorte.id, name: 'Sede Norte de antes' }],
    })

    const read = await record({ person: owner, company }, id)

    expect(namesOf(read.paths)).toEqual([['Finanzas'], ['Sede Norte de antes', 'Almacén Norte']])
    expect(read.units.map((unit) => unit.name)).toEqual(['Finanzas', 'Almacén Norte'])
  })

  it('brings the other entries of its request, and none of another', async () => {
    const { company, luis, owner } = await northwind()
    const change = (requestId: string, minutes: number) => ({
      at: minutesAgo(minutes),
      actorId: luis.userId,
      target: { type: 'company' as const, id: company.id },
      requestId,
    })
    const [first = '', second = '', third = ''] = await insertEntries(company, [
      change('one-action', 3),
      change('one-action', 2),
      change('one-action', 1),
      change('another', 1),
    ])

    const read = await record({ person: owner, company }, second)

    expect(read.id).toBe(second)
    expect(read.sameRequest.map((entry) => entry.id)).toEqual([third, first])
    expect(Object.keys(read.sameRequest[0] ?? {}).sort()).toEqual([
      'action',
      'createdAt',
      'id',
      'target',
      'units',
    ])
  })

  it('brings at most the 20 newest of its request, and the entry itself always', async () => {
    const { company, luis, owner } = await northwind()
    const ids = await insertEntries(
      company,
      Array.from({ length: 30 }, (_, index) => ({
        at: minutesAgo(index + 1),
        actorId: luis.userId,
        target: { type: 'company' as const, id: company.id },
        requestId: 'many',
      })),
    )

    const read = await record({ person: owner, company }, ids[29] ?? '')

    expect(read.sameRequest.map((entry) => entry.id)).toEqual(ids.slice(0, 20))
  })

  it('@id:companies-596-7 says who left with their name and who has no account without one, and no email', async () => {
    const { company, luis, owner } = await northwind()
    const pablo = await addMember(company, { name: 'Pablo Ruiz', roles: [{ role: 'viewer' }] })
    const nora = await addMember(company, { name: 'Nora Puig', roles: [{ role: 'viewer' }] })
    const removed = (userId: string) => ({
      at: minutesAgo(5),
      actorId: luis.userId,
      action: 'core.members.removed',
      target: { type: 'member' as const, id: userId },
    })
    const [ofPablo = '', ofNora = ''] = await insertEntries(company, [
      removed(pablo.userId),
      removed(nora.userId),
    ])
    await nameAccount(pablo.userId, 'Pablo Ruiz')
    await leave(company, pablo)
    await leave(company, nora)
    await deleteAccount(nora)

    const response = await ask({ person: owner, company }, ofPablo)

    const body = await response.text()
    expect(JSON.parse(body).target).toMatchObject({ name: 'Pablo Ruiz', state: 'left' })
    expect(body).not.toContain('@')
    expect((await record({ person: owner, company }, ofNora)).target).toMatchObject({
      name: null,
      state: 'deleted',
    })
  })
})

describe('the record of what support did', () => {
  it('@id:companies-596-4 it says neither who nor why, and brings the rest of the visit', async () => {
    const { company, owner } = await northwind()
    const staff = await supportPerson()
    const REASON = 'Ticket de soporte 42: no carga la estructura'
    const act = (minutes: number, more: { requestId: string; action?: string }) =>
      insertSupportEntry(company, {
        actorId: staff.userId,
        reason: REASON,
        at: minutesAgo(minutes),
        ...more,
      })
    const left = await act(5, { requestId: 'visit', action: 'core.support.left' })
    const entered = await act(45, { requestId: 'visit' })
    await act(50, { requestId: 'another visit' })
    // The same id of request, days before: another visit.
    await act(3 * 24 * 60, { requestId: 'visit' })

    const response = await ask({ person: owner, company }, entered)

    expect(response.status).toBe(200)
    const body = await response.text()
    for (const secret of [staff.userId, staff.name, staff.email, REASON, 'reason', 'requestId'])
      expect(body).not.toContain(secret)
    expect(JSON.parse(body)).toMatchObject({
      id: entered,
      area: 'support',
      actor: { type: 'support' },
      paths: [],
      sameRequest: [{ id: left, action: 'core.support.left' }],
    })
  })
})

describe('an entry that is not there', () => {
  const NOT_FOUND = { status: 404, code: 'companies.not_found' }

  it("@id:companies-596-5 one that does not exist and another company's, or its support's, are the same 404", async () => {
    const { company, owner } = await northwind()
    const other = await northwind()
    const staff = await supportPerson()
    const [theirs] = await entriesOf(other.company.id)
    const support = await insertSupportEntry(other.company, {
      actorId: staff.userId,
      reason: 'x',
      at: minutesAgo(5),
    })

    for (const id of [crypto.randomUUID(), 'not-an-id', theirs?.id ?? '', support])
      await expectProblem(await ask({ person: owner, company }, id), NOT_FOUND)
  })

  it("does not mix another company's entries of the same request id", async () => {
    const { company, owner, luis } = await northwind()
    const other = await northwind()
    const change = (of: Company) => ({
      at: minutesAgo(5),
      actorId: luis.userId,
      target: { type: 'company' as const, id: of.id },
      requestId: 'shared',
    })
    const id = await insertEntry(company, change(company))
    await insertEntry(other.company, change(other.company))

    expect((await record({ person: owner, company }, id)).sameRequest).toEqual([])
  })

  it('@id:companies-596-5 who may not read the history gets 403, whether it exists or not', async () => {
    const { company, tree } = await northwind()
    const [entry] = await entriesOf(company.id)
    const readers: Person[] = [
      await addMember(company, { roles: [{ role: 'member' }] }),
      await addMember(company, { roles: [{ role: 'admin', unitId: tree.sedeNorte.id }] }),
    ]

    for (const person of readers)
      for (const id of [entry?.id ?? '', crypto.randomUUID()])
        await expectProblem(await ask({ person, company }, id), {
          status: 403,
          code: 'companies.forbidden',
        })
    await expectProblem(
      await ask({ person: await newSession(), company }, entry?.id ?? ''),
      NOT_FOUND,
    )
  })
})
