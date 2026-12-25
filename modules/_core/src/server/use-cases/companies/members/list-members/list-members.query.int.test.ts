import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { addMember, insertUnit, ownCompany, rootOf } from '../../units/units.test-support'
import { northwindWithPeople } from '../_shared/northwind.test-support'
import {
  askMembers,
  members,
  namesOf,
  roleCounts,
  setMember,
  turnOff,
} from './list-members.test-support'

// Ticket #410: `GET /api/t/:slug/members` follows the list contract: search, filters, order and pages.

// Northwind asked by its owner.
async function asOwner() {
  const northwind = await northwindWithPeople()
  const { owner, company } = northwind

  return {
    ...northwind,
    ask: (query: Record<string, string> = {}) => members({ token: owner.token, company, query }),
  }
}

describe('the search', () => {
  it('@id:companies-410-12 finds a name whatever its case and accents, in both directions', async () => {
    const { company, ask } = await asOwner()
    await addMember(company, { name: 'Álvaro Núñez', roles: [{ role: 'viewer' }] })

    for (const q of ['ALVARO', 'álvaro', ' nuñez ', 'NÚÑEZ'])
      expect(namesOf(await ask({ q })), q).toEqual(['Álvaro Núñez'])
    // Never letters a-f only: the search looks in the email too, and theirs is a random UUID.
    expect(namesOf(await ask({ q: 'lúis' }))).toEqual(['Luis'])
  })

  it('@id:companies-410-12 looks in the email too, and takes % and _ as they are', async () => {
    const { company, luis, ask } = await asOwner()
    await setMember(company, { memberId: luis.memberId, email: 'almacen_7@example.com' })

    expect(namesOf(await ask({ q: 'ALMACEN_7@' }))).toEqual(['Luis'])
    expect(namesOf(await ask({ q: 'n_7' }))).toEqual(['Luis'])
    expect(namesOf(await ask({ q: 'l_macen' }))).toEqual([])
    expect(namesOf(await ask({ q: '%' }))).toEqual([])
  })
})

describe('the filters', () => {
  it('@id:companies-410-1 by role, on the strongest one; several add up and «none» is no active access', async () => {
    const { company, tree, ask } = await asOwner()
    await addMember(company, { name: 'Iris', roles: [] })
    await addMember(company, {
      name: 'Eva',
      roles: [{ role: 'viewer' }, { role: 'admin', unitId: tree.sedeSur.id }],
    })

    expect(namesOf(await ask({ 'f.role': 'owner,admin' }))).toEqual(['Ana', 'Bea', 'Eva', 'Rosa'])
    expect(namesOf(await ask({ 'f.role': 'viewer' }))).toEqual(['Luis'])
    expect(namesOf(await ask({ 'f.role': 'none' }))).toEqual(['Iris'])
  })

  it('@id:companies-410-9 by unit: who has an access on it or inside it, not who reaches it from above', async () => {
    const { company, tree, ask } = await asOwner()

    expect(namesOf(await ask({ 'f.unit': tree.sedeNorte.id }))).toEqual(['Bea', 'Marta'])
    expect(namesOf(await ask({ 'f.unit': tree.almacenNorte.id }))).toEqual(['Marta'])
    expect(namesOf(await ask({ 'f.unit': tree.oficinaNorte.id }))).toEqual([])
    expect((await ask({ 'f.unit': company.id })).total).toBe(5)
  })

  it('@id:companies-410-9 a unit turned off finds nobody: its accesses do not count', async () => {
    const { company, tree, ask } = await asOwner()
    await turnOff(company, tree.finanzas.id)

    expect(await ask({ 'f.unit': tree.finanzas.id })).toMatchObject({ items: [], total: 0 })
  })

  it('@id:companies-410-14 a unit outside the branch, of another company or unknown gives the same empty list', async () => {
    const { company, tree, bea } = await northwindWithPeople()
    const contoso = await ownCompany('Contoso')
    const foreign = await insertUnit(contoso.company, {
      name: 'Contoso Norte',
      kind: 'Sede',
      parent: rootOf(contoso.company),
    })
    const all = await members({ token: bea.token, company })

    for (const id of [tree.finanzas.id, tree.sedeSur.id, foreign.id, crypto.randomUUID(), 'x'])
      expect(await members({ token: bea.token, company, query: { 'f.unit': id } }), id).toEqual({
        items: [],
        total: 0,
        counts: all.counts,
      })
  })

  it('@id:companies-410-12 the search works together with every filter, the deepest query D1 is asked', async () => {
    const { company, tree, bea, ask } = await asOwner()
    const query = { q: 'márta', 'f.role': 'owner,admin,member,viewer,none', sort: '-role' }

    expect(namesOf(await ask({ ...query, 'f.unit': company.id }))).toEqual(['Marta'])
    const branch = { ...query, 'f.unit': tree.sedeNorte.id }
    expect(namesOf(await members({ token: bea.token, company, query: branch }))).toEqual(['Marta'])
  })

  it('@id:companies-410-1 the figures do not move with the filters or the search; the total does', async () => {
    const { tree, ask } = await asOwner()
    const everyone = { owner: 1, admin: 2, member: 1, viewer: 1, none: 0 }
    const queries: Record<string, string>[] = [
      { 'f.role': 'viewer' },
      { 'f.unit': tree.finanzas.id },
      { q: 'luis' },
    ]

    for (const query of queries) {
      const page = await ask(query)
      expect(page.total).toBe(1)
      expect(roleCounts(page)).toEqual(everyone)
    }
  })
})

describe('the order and the pages', () => {
  it('@id:companies-410-1 by name, ignoring case and accents, and by email who has no name', async () => {
    const { company, luis, ask } = await asOwner()
    for (const name of ['Álvaro', 'berta', 'Zoe'])
      await addMember(company, { name, roles: [{ role: 'viewer' }] })
    await setMember(company, { memberId: luis.memberId, name: null, email: 'nadie@example.com' })
    const byName = ['Álvaro', 'Ana', 'Bea', 'berta', 'Marta', null, 'Rosa', 'Zoe']

    expect(namesOf(await ask())).toEqual(byName)
    expect(namesOf(await ask({ sort: 'name' }))).toEqual(byName)
    expect(namesOf(await ask({ sort: '-name' }))).toEqual(byName.toReversed())
  })

  it('@id:companies-410-1 by role, from the owner down and back', async () => {
    const { company, rosa, ask } = await asOwner()
    // One person for each role: Bea is the only administrator left.
    await setMember(company, { memberId: rosa.memberId, status: 'leaving' })

    expect(namesOf(await ask({ sort: 'role' }))).toEqual(['Ana', 'Bea', 'Marta', 'Luis'])
    expect(namesOf(await ask({ sort: '-role' }))).toEqual(['Luis', 'Marta', 'Bea', 'Ana'])
  })

  it('@id:companies-410-1 the pages share the total and repeat nobody, though they share the name', async () => {
    const { company, ask } = await asOwner()
    for (let twin = 0; twin < 3; twin++)
      await addMember(company, { name: 'Bea', roles: [{ role: 'viewer' }] })

    const pages = await Promise.all(
      ['1', '2', '3', '4'].map((page) => ask({ page, pageSize: '3' })),
    )

    expect(pages.map(({ total }) => total)).toEqual([8, 8, 8, 8])
    expect(pages.map(({ items }) => items.length)).toEqual([3, 3, 2, 0])
    expect(new Set(pages.flatMap(({ items }) => items.map(({ userId }) => userId))).size).toBe(8)
  })

  it('@id:companies-410-1 what the list does not know is a 400', async () => {
    const { company, owner } = await northwindWithPeople()
    const queries: Record<string, string>[] = [
      { 'f.role': 'boss' },
      { 'f.status': 'active' },
      { sort: 'email' },
      { q: 'a'.repeat(101) },
      { page: '0' },
      { pageSize: '0' },
    ]

    for (const query of queries)
      await expectProblem(await askMembers({ token: owner.token, company, query }), {
        status: 400,
        code: 'companies.invalid_request',
      })
  })
})
