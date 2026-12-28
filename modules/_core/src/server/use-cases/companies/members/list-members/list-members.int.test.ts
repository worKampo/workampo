import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { newSession } from '../../creation/create-company/create-company.test-support'
import { leave } from '../../history/history.people.test-support'
import { addMember, ownCompany } from '../../units/units.test-support'
import { insertAccess, setLeaving } from '../_shared/members.test-support'
import { northwindWithPeople } from '../_shared/northwind.test-support'
import {
  askMembers,
  members,
  namesOf,
  roleCounts,
  rowOf,
  setMember,
  turnOff,
} from './list-members.test-support'

// Ticket #410: who is in the list of `GET /api/t/:slug/members`, and what each asker learns of them. How it is
// searched, filtered, sorted and paged is in list-members.query.int.test.ts.

const AT = '2026-12-20T00:00:00.000Z'

describe('the people of the company', () => {
  it('@id:companies-410-1 the owner sees everyone by name, themselves in the whole company', async () => {
    const { company, owner } = await northwindWithPeople()

    const page = await members({ token: owner.token, company })

    expect(namesOf(page)).toEqual(['Ana', 'Bea', 'Luis', 'Marta', 'Rosa'])
    expect(page.total).toBe(5)
    expect(roleCounts(page)).toEqual({ owner: 1, admin: 2, member: 1, viewer: 1, none: 0 })
    expect(rowOf(page, owner)).toEqual({
      id: owner.userId,
      type: 'member',
      userId: owner.userId,
      name: 'Ana',
      email: expect.stringContaining('@'),
      avatarKey: null,
      access: {
        roleKey: 'owner',
        unit: { id: company.id, name: 'Northwind Logistics', isRoot: true },
      },
      status: 'active',
      accesses: 1,
      hasAccessOutside: false,
      invitation: null,
    })
  })

  it('@id:companies-410-3 with several accesses the strongest role shows, though it is deeper, and how many there are', async () => {
    const { company, tree, owner } = await northwindWithPeople()
    const strongest = await addMember(company, {
      name: 'Eva',
      roles: [
        { role: 'viewer' },
        { role: 'member', unitId: tree.sedeSur.id },
        { role: 'admin', unitId: tree.almacenNorte.id },
      ],
    })

    const row = rowOf(await members({ token: owner.token, company }), strongest)

    expect(row.access).toEqual({
      roleKey: 'admin',
      unit: { id: tree.almacenNorte.id, name: 'Almacén Norte', isRoot: false },
    })
    expect(row.accesses).toBe(3)
  })

  it('@id:companies-410-3 with the same role twice, the unit nearest to the company shows', async () => {
    const { company, tree, owner, marta } = await northwindWithPeople()

    const row = rowOf(await members({ token: owner.token, company }), marta)

    expect(row.access).toEqual({
      roleKey: 'member',
      unit: { id: tree.sedeSur.id, name: 'Sede Sur', isRoot: false },
    })
    expect(row.accesses).toBe(2)
  })

  it('@id:companies-410-3 an access on a unit turned off does not count, neither for the role nor for «+N»', async () => {
    const { company, tree, owner } = await northwindWithPeople()
    const { userId } = await addMember(company, {
      roles: [
        { role: 'admin', unitId: tree.finanzas.id },
        { role: 'viewer', unitId: tree.sedeSur.id },
      ],
    })
    await turnOff(company, tree.finanzas.id)

    const row = rowOf(await members({ token: owner.token, company }), { userId })

    expect(row).toMatchObject({ access: { roleKey: 'viewer' }, accesses: 1 })
  })

  it('@id:companies-410-1 whoever sees the whole company also sees who has no active access', async () => {
    const { company, tree, owner, rosa, luis } = await northwindWithPeople()
    const nobody = await addMember(company, { name: 'Iris', roles: [] })
    await turnOff(company, tree.finanzas.id)

    for (const { token } of [owner, rosa]) {
      const page = await members({ token, company })
      for (const person of [nobody, luis])
        expect(rowOf(page, person)).toMatchObject({ access: null, accesses: 0 })
      expect(roleCounts(page)).toMatchObject({ viewer: 0, none: 2 })
    }
  })

  it('@id:companies-410-1 someone with no name yet is in the list, with their email', async () => {
    const { company, owner, luis } = await northwindWithPeople()
    await setMember(company, { memberId: luis.memberId, name: null, email: 'luis@example.com' })

    expect(rowOf(await members({ token: owner.token, company }), luis)).toMatchObject({
      name: null,
      email: 'luis@example.com',
    })
  })

  it('@id:companies-410-1 someone suspended is still of the company: in the list and in the figures', async () => {
    const { owner, company, luis } = await northwindWithPeople()
    await setMember(company, { memberId: luis.memberId, status: 'suspended' })

    const page = await members({ token: owner.token, company })
    expect(namesOf(page)).toContain('Luis')
    expect(roleCounts(page)).toMatchObject({ viewer: 1 })
  })

  it('@id:companies-410-8 who left or is leaving is not in the list nor in the figures', async () => {
    const { company, owner, luis, marta } = await northwindWithPeople()
    await leave(company, luis)
    await setLeaving(company, marta.memberId)

    const page = await members({ token: owner.token, company })

    expect(namesOf(page)).toEqual(['Ana', 'Bea', 'Rosa'])
    expect(page.total).toBe(3)
    expect(roleCounts(page)).toEqual({ owner: 1, admin: 2, member: 0, viewer: 0, none: 0 })
  })
})

describe('an administrator of only a branch', () => {
  it('@id:companies-410-6 sees only who has an access in Sede Norte or inside it, and the figures count only them', async () => {
    const { company, bea } = await northwindWithPeople()
    await addMember(company, { name: 'Iris', roles: [] })

    const page = await members({ token: bea.token, company })

    expect(namesOf(page)).toEqual(['Bea', 'Marta'])
    expect(page.total).toBe(2)
    expect(roleCounts(page)).toEqual({ owner: 0, admin: 1, member: 1, viewer: 0, none: 0 })
  })

  it('@id:companies-410-6 being a Lector of the whole company besides shows them nobody else', async () => {
    const { company, tree } = await northwindWithPeople()
    const { token } = await addMember(company, {
      name: 'Eva',
      roles: [{ role: 'viewer' }, { role: 'admin', unitId: tree.sedeNorte.id }],
    })

    const page = await members({ token, company })

    expect(namesOf(page)).toEqual(['Bea', 'Eva', 'Marta'])
    expect(page.items.map((item) => item.accesses)).toEqual([1, 1, 1])
  })

  it('@id:companies-410-6 with two branches sees the people of both, once each', async () => {
    const { company, tree } = await northwindWithPeople()
    const { token } = await addMember(company, {
      name: 'Eva',
      roles: [
        { role: 'admin', unitId: tree.sedeNorte.id },
        { role: 'admin', unitId: tree.almacenNorte.id },
        { role: 'admin', unitId: tree.finanzas.id },
      ],
    })

    const page = await members({ token, company })

    expect(namesOf(page)).toEqual(['Bea', 'Eva', 'Luis', 'Marta'])
    expect(page.items.map((item) => item.accesses)).toEqual([1, 3, 1, 1])
  })

  it('@id:companies-410-13 neither the role nor «+N» tells of the accesses outside the branch', async () => {
    const { company, tree, bea, marta } = await northwindWithPeople()
    const eva = await addMember(company, {
      name: 'Eva',
      roles: [
        { role: 'member', unitId: tree.sedeNorte.id },
        { role: 'admin', unitId: tree.finanzas.id },
      ],
    })

    const page = await members({ token: bea.token, company })
    const admins = await members({ token: bea.token, company, query: { 'f.role': 'admin' } })

    expect(rowOf(page, eva)).toMatchObject({
      access: { roleKey: 'member', unit: { name: 'Sede Norte' } },
      accesses: 1,
    })
    expect(rowOf(page, marta)).toMatchObject({
      access: { roleKey: 'member', unit: { name: 'Almacén Norte' } },
      accesses: 1,
    })
    expect(roleCounts(page)).toMatchObject({ admin: 1, member: 2 })
    expect(namesOf(admins)).toEqual(['Bea'])
  })

  it('@id:companies-414-7 is told only that someone has accesses outside it, on or off, and never where', async () => {
    const { company, tree, owner, bea, marta } = await northwindWithPeople()
    const outside = async () => {
      const page = await members({ token: bea.token, company })
      expect(JSON.stringify(page)).not.toContain(tree.sedeSur.id)

      return [rowOf(page, bea), rowOf(page, marta)].map((row) => row.hasAccessOutside)
    }

    expect(await outside()).toEqual([false, true])
    await turnOff(company, tree.sedeSur.id)
    expect(await outside()).toEqual([false, true])
    const all = await members({ token: owner.token, company })
    expect(all.items.some((item) => item.hasAccessOutside)).toBe(false)
  })

  it('@id:companies-410-6 searching for someone outside the branch finds nobody', async () => {
    const { company, bea } = await northwindWithPeople()

    const page = await members({ token: bea.token, company, query: { q: 'Luis' } })

    expect(page).toMatchObject({ items: [], total: 0 })
    expect(roleCounts(page)).toMatchObject({ viewer: 0 })
  })
})

describe('who may not ask', () => {
  it('@id:companies-410-2 a Miembro or a Lector gets 403, wherever their access is', async () => {
    const { company, luis, marta } = await northwindWithPeople()
    const askers = [
      await addMember(company, { roles: [{ role: 'member' }] }),
      await addMember(company, { roles: [{ role: 'viewer' }] }),
      luis,
      marta,
    ]

    for (const { token } of askers)
      await expectProblem(await askMembers({ token, company }), {
        status: 403,
        code: 'companies.forbidden',
      })
  })

  // The owner's 200 proves the route is there: without it the 404 would prove nothing.
  it('@id:companies-410-6 whoever is not of the company gets its 404', async () => {
    const { company, owner } = await northwindWithPeople()
    const other = await ownCompany('Contoso')

    expect((await askMembers({ token: owner.token, company })).status).toBe(200)
    for (const { token } of [await newSession(), other.owner])
      await expectProblem(await askMembers({ token, company }), {
        status: 404,
        code: 'companies.not_found',
      })
  })
})

describe('isolation between companies', () => {
  it('@id:companies-410-6 someone in two companies shows in each only with the accesses of that one', async () => {
    const { company, owner } = await northwindWithPeople()
    const contoso = await ownCompany('Contoso')
    const eva = await addMember(company, { name: 'Eva', roles: [{ role: 'viewer' }] })
    const memberId = crypto.randomUUID()
    await env.DB_SHARD_1.prepare(
      "INSERT INTO core_members (id, tenant_id, user_id, status, name, email, avatar_key, alt_key, copied_at, created_at, updated_at, updated_by) VALUES (?, ?, ?, 'active', 'Eva', 'eva@example.com', NULL, NULL, ?, ?, ?, ?)",
    )
      .bind(memberId, contoso.company.id, eva.userId, AT, AT, AT, eva.userId)
      .run()
    await insertAccess(contoso.company, {
      memberId,
      roleKey: 'admin',
      unitId: contoso.company.id,
      createdAt: AT,
    })

    const here = await members({ token: owner.token, company })
    const there = await members({ token: contoso.owner.token, company: contoso.company })

    expect(rowOf(here, eva)).toMatchObject({ access: { roleKey: 'viewer' }, accesses: 1 })
    expect(here.total).toBe(6)
    expect(rowOf(there, eva)).toMatchObject({ access: { roleKey: 'admin' }, accesses: 1 })
    expect(there.total).toBe(2)
  })
})
