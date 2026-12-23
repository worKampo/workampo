import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { newSession } from '../../creation/create-company/create-company.test-support'
import { addMember, type Company } from '../../units/units.test-support'
import {
  deleteAccount,
  emailOf,
  leave,
  nameAccount,
  supportPerson,
} from '../history.people.test-support'
import { northwind } from '../history.test-support'
import {
  daysAgo,
  historyCall,
  insertEntries,
  insertSupportEntry,
  minutesAgo,
  type NewEntry,
} from '../list-history/list-history.test-support'

// Ticket #597: `GET /api/t/:slug/history-participants`, the people the filters «Quién lo hizo» and «Sobre» offer.

type HistoryPerson = {
  userId: string
  name: string | null
  state: 'member' | 'left'
  isActor: boolean
  isTarget: boolean
}
type Caller = { token: string; slug: string }

// `/history-participants`: the call's helper adds it to `/history`.
const PEOPLE = { path: '-participants' }

async function peopleOf(caller: Caller) {
  const response = await historyCall(caller, PEOPLE)
  expect(response.status).toBe(200)

  return (await response.json<{ items: HistoryPerson[] }>()).items
}

const on = (company: Company) => ({ type: 'company' as const, id: company.id })
const about = (userId: string) => ({ type: 'member' as const, id: userId })

async function withOwner() {
  const found = await northwind()
  const { company, owner } = found

  return { ...found, caller: { token: owner.token, slug: company.slug } }
}

// Luis did something to Bea, Marc only did, Pablo was only done to; Zoe has no entry.
async function withPeople() {
  const found = await withOwner()
  const { company, luis } = found
  const join = async (name: string) => {
    const person = await addMember(company, { roles: [{ role: 'viewer' }], name })
    await nameAccount(person.userId, name)

    return person
  }
  const bea = await join('Bea')
  const marc = await join('Marc')
  const pablo = await join('Pablo Ruiz')
  const zoe = await join('Zoe')
  const entries: NewEntry[] = [
    { at: minutesAgo(5), actorId: luis.userId, target: about(bea.userId) },
    { at: minutesAgo(6), actorId: luis.userId, target: about(bea.userId) },
    { at: minutesAgo(7), actorId: marc.userId, target: on(company) },
    { at: daysAgo(400), actorId: luis.userId, target: about(pablo.userId) },
  ]
  await insertEntries(company, entries)

  return { ...found, bea, marc, pablo, zoe }
}

describe('the people a history names', () => {
  it('@id:companies-597-1 each one once, of any date, by name, with whether they did it or it is about them', async () => {
    const { caller, owner, luis, bea, marc, pablo, zoe } = await withPeople()

    const items = await peopleOf(caller)

    const member = (
      userId: string,
      fields: Pick<HistoryPerson, 'name' | 'isActor' | 'isTarget'>,
    ) => ({
      userId,
      state: 'member',
      ...fields,
    })
    const did = { isActor: true, isTarget: false }
    const done = { isActor: false, isTarget: true }
    expect(items.filter((item) => item.userId !== owner.userId)).toEqual([
      member(bea.userId, { name: 'Bea', ...done }),
      member(luis.userId, { name: 'Luis', ...did }),
      member(marc.userId, { name: 'Marc', ...did }),
      member(pablo.userId, { name: 'Pablo Ruiz', ...done }),
    ])
    expect(items.filter((item) => item.userId === owner.userId)).toMatchObject([
      { isActor: true, state: 'member' },
    ])
    const names = items.map((item) => item.name ?? '')
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'es')))
    expect(items.map((item) => item.userId)).not.toContain(zoe.userId)
  })

  it('@id:companies-597-1 who left comes as «left», with their name; a deleted account never comes', async () => {
    const { company, caller, bea, pablo } = await withPeople()
    await leave(company, bea)
    await nameAccount(bea.userId, 'Bea Gil')
    await leave(company, pablo)
    await deleteAccount(pablo)

    const items = await peopleOf(caller)

    expect(items.find((item) => item.userId === bea.userId)).toEqual({
      userId: bea.userId,
      name: 'Bea Gil',
      state: 'left',
      isActor: false,
      isTarget: true,
    })
    expect(items.map((item) => item.userId)).not.toContain(pablo.userId)
  })

  it('@id:companies-597-1 no email of anyone is in the answer', async () => {
    const { caller, owner, luis, bea, marc } = await withPeople()

    const response = await historyCall(caller, PEOPLE)

    expect(response.status).toBe(200)
    const body = await response.text()
    expect(body).toContain(bea.userId)
    for (const { userId } of [owner, luis, bea, marc])
      expect(body).not.toContain(await emailOf(userId))
  })

  it('@id:companies-597-1 who acted as support never comes', async () => {
    const { company, caller, luis } = await withPeople()
    const staff = await supportPerson()
    await insertSupportEntry(company, {
      actorId: staff.userId,
      reason: 'Ticket de soporte 7',
      at: minutesAgo(3),
    })

    const response = await historyCall(caller, PEOPLE)

    expect(response.status).toBe(200)
    const body = await response.text()
    expect(body).toContain(luis.userId)
    for (const secret of [staff.userId, staff.name, staff.email]) expect(body).not.toContain(secret)
  })

  it("@id:companies-597-1 another company's people never come, nor what someone of both did there", async () => {
    const { company, caller, marc } = await withPeople()
    const other = await withPeople()
    // Marc did nothing to anyone here who is of the other company; there, he is also an actor and a target.
    await insertEntries(other.company, [
      { at: minutesAgo(2), actorId: marc.userId, target: about(marc.userId) },
    ])

    const items = await peopleOf(caller)

    expect(company.id).not.toBe(other.company.id)
    expect(items.find((item) => item.userId === marc.userId)).toMatchObject({ isTarget: false })
    for (const stranger of [other.luis, other.bea, other.marc, other.pablo, other.owner])
      expect(items.map((item) => item.userId)).not.toContain(stranger.userId)
  })

  it('@id:companies-597-1 more people in the entries than a query takes values', async () => {
    const { company, caller, luis, owner } = await withOwner()
    await insertEntries(
      company,
      Array.from({ length: 120 }, (_, index) => ({
        at: minutesAgo(5 + index),
        actorId: luis.userId,
        // Accounts that no longer exist.
        target: about(crypto.randomUUID()),
      })),
    )

    const items = await peopleOf(caller)

    expect(items.map((item) => item.userId).sort()).toEqual([luis.userId, owner.userId].sort())
  })
})

describe('who reads the people of a history', () => {
  it('@id:companies-597-1 the owner and an admin of the whole company', async () => {
    const { company, owner, luis } = await withPeople()

    for (const { token } of [owner, luis])
      expect((await peopleOf({ token, slug: company.slug })).length).toBeGreaterThan(0)
  })

  it('@id:companies-597-1 an admin only of Sede Norte, a member and a viewer get 403', async () => {
    const { company, tree, caller } = await withPeople()
    await peopleOf(caller)

    for (const roles of [
      [{ role: 'admin', unitId: tree.sedeNorte.id }],
      [{ role: 'member' }],
      [{ role: 'viewer' }],
    ]) {
      const { token } = await addMember(company, { roles })
      await expectProblem(await historyCall({ token, slug: company.slug }, PEOPLE), {
        status: 403,
        code: 'companies.forbidden',
      })
    }
  })

  it('@id:companies-597-1 someone outside the company gets the 404 of any other company route', async () => {
    const { company, caller } = await withPeople()
    await peopleOf(caller)
    const { token } = await newSession()

    await expectProblem(await historyCall({ token, slug: company.slug }, PEOPLE), {
      status: 404,
      code: 'companies.not_found',
    })
  })

  it('@id:companies-597-1 it only reads: no method writes there', async () => {
    const { caller } = await withPeople()
    await peopleOf(caller)

    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE'])
      expect((await historyCall(caller, { ...PEOPLE, method })).status, method).toBe(404)
  })
})
