import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { deactivateApi } from './deactivate-unit/deactivate-unit.test-support'
import { shardUnits } from './units.shard.test-support'
import {
  addMember,
  type Company,
  ownCompany,
  type Person,
  page,
  rowNamed,
  seedNorthwind,
  type UnitAccess,
  unitsApi,
} from './units.test-support'

// Ticket #74: the units routes on can(), over HTTP. The tree is seen by every member. Changing a unit needs
// core.units.manage there (403 when not, as the unit is seen). The accesses of a unit, and the admins and
// people of the rows, need core.members.view there: outside the caller's branches they do not exist (404),
// and a role that sees them nowhere gets 403 (decision 3, #103).

const FORBIDDEN = { status: 403, code: 'companies.forbidden' }
const NOT_FOUND = { status: 404, code: 'companies.not_found' }

async function northwind() {
  const { owner, company } = await ownCompany('Northwind Logistics')
  const tree = await seedNorthwind(company)

  return { owner, company, tree }
}

type Tree = Awaited<ReturnType<typeof seedNorthwind>>

const ALL = (tree: Tree) => [
  tree.root,
  tree.sedeNorte,
  tree.almacenNorte,
  tree.oficinaNorte,
  tree.sedeSur,
  tree.almacenSur,
  tree.finanzas,
]

// Every change the units API offers on `unit`, each answered by the API: none may get through.
async function expectNoChange(
  person: Person,
  { company, unit, tree }: { company: Company; unit: { id: string }; tree: Tree },
) {
  const api = unitsApi(person.token, company.slug)
  const units = deactivateApi(person.token, company.slug)
  const target = unit.id === tree.finanzas.id ? tree.sedeSur : tree.finanzas
  for (const answer of [
    await api.update(unit.id, { name: 'Otra' }),
    await api.create({ parentId: unit.id, name: 'Nueva', kind: 'Área' }),
    await api.move(unit.id, target.id),
    await api.preview(unit.id, target.id),
    await units.preview(unit.id),
    await units.deactivate(unit.id),
    await units.reactivate(unit.id),
  ])
    await expectProblem(answer, FORBIDDEN)
}

describe('a viewer of the root', () => {
  it('@id:companies-74-2 sees the whole tree', async () => {
    const { company } = await northwind()
    const viewer = await addMember(company, { roles: [{ role: 'viewer' }] })

    const units = await page(viewer.token, company.slug)

    expect(units.items.map((row) => row.name).sort()).toEqual(
      [
        'Almacén Norte',
        'Almacén Sur',
        'Finanzas',
        'Northwind Logistics',
        'Oficina Norte',
        'Sede Norte',
        'Sede Sur',
      ].sort(),
    )
  })

  it('@id:companies-74-2 gets 403 for every core action on every unit, and nothing changes', async () => {
    const { company, tree } = await northwind()
    const viewer = await addMember(company, { roles: [{ role: 'viewer' }] })
    const before = await shardUnits(company)

    for (const unit of ALL(tree)) {
      await expectProblem(await unitsApi(viewer.token, company.slug).access(unit.id), FORBIDDEN)
      if (unit !== tree.root) await expectNoChange(viewer, { company, unit, tree })
    }
    expect(await shardUnits(company)).toEqual(before)
  })
})

describe('an admin only of Sede Norte', () => {
  it('@id:companies-74-3 sees the accesses of Sede Norte, Almacén Norte and Oficina Norte', async () => {
    const { company, tree } = await northwind()
    const admin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })

    for (const unit of [tree.sedeNorte, tree.almacenNorte, tree.oficinaNorte])
      expect((await unitsApi(admin.token, company.slug).access(unit.id)).status).toBe(200)
  })

  it('@id:companies-74-3 creates, renames, moves and deactivates inside Sede Norte, never Sede Norte itself', async () => {
    const { company, tree } = await northwind()
    const admin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })
    const api = unitsApi(admin.token, company.slug)

    expect(
      (await api.create({ parentId: tree.sedeNorte.id, name: 'Almacén Este', kind: 'Área' }))
        .status,
    ).toBe(201)
    expect((await api.update(tree.almacenNorte.id, { name: 'Almacén Central' })).status).toBe(200)
    expect((await api.move(tree.almacenNorte.id, tree.oficinaNorte.id)).status).toBe(200)
    expect(
      (await deactivateApi(admin.token, company.slug).deactivate(tree.oficinaNorte.id)).status,
    ).toBe(200)
    await expectProblem(await api.update(tree.sedeNorte.id, { name: 'Sede Central' }), FORBIDDEN)
    await expectProblem(
      await deactivateApi(admin.token, company.slug).deactivate(tree.sedeNorte.id),
      FORBIDDEN,
    )
  })

  it('@id:companies-74-3 in Sede Sur and Finanzas changes nothing: 403, as it sees them in the tree', async () => {
    const { company, tree } = await northwind()
    const admin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })
    const before = await shardUnits(company)

    for (const unit of [tree.sedeSur, tree.almacenSur, tree.finanzas])
      await expectNoChange(admin, { company, unit, tree })
    expect(await shardUnits(company)).toEqual(before)
  })

  it('@id:companies-74-8 asking the accesses of Sede Sur is a 404, as if it did not exist', async () => {
    const { company, tree } = await northwind()
    const admin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })

    await expectProblem(
      await unitsApi(admin.token, company.slug).access(tree.sedeSur.id),
      NOT_FOUND,
    )
  })

  it('@id:companies-74-8 the accesses of Almacén Sur, Finanzas and the company are 404 too, the same as an unknown unit', async () => {
    const { company, tree } = await northwind()
    const admin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })
    const api = unitsApi(admin.token, company.slug)
    const unknown = await (await api.access(crypto.randomUUID())).text()

    for (const unit of [tree.almacenSur, tree.finanzas, tree.root]) {
      const answer = await api.access(unit.id)
      expect(answer.status).toBe(404)
      expect(await answer.text()).toBe(unknown)
    }
  })

  it('@id:companies-74-8 changing Sede Sur, which it sees in the tree, is a 403', async () => {
    const { company, tree } = await northwind()
    const admin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })

    await expectProblem(
      await unitsApi(admin.token, company.slug).update(tree.sedeSur.id, { name: 'Otra' }),
      FORBIDDEN,
    )
  })
})

describe('an admin of the root', () => {
  it('manages every unit and every unit’s accesses, but not the root', async () => {
    const { company, tree } = await northwind()
    const admin = await addMember(company, { roles: [{ role: 'admin' }] })
    const api = unitsApi(admin.token, company.slug)

    for (const unit of ALL(tree)) expect((await api.access(unit.id)).status).toBe(200)
    expect(
      (await api.create({ parentId: company.id, name: 'Logística', kind: 'Sede' })).status,
    ).toBe(201)
    for (const unit of [tree.sedeNorte, tree.sedeSur, tree.finanzas])
      expect((await api.update(unit.id, { kind: 'Delegación' })).status).toBe(200)
    await expectProblem(await api.update(company.id, { name: 'Otra' }), FORBIDDEN)
  })
})

describe('a viewer of the root who is admin of Sede Sur', () => {
  it('is admin in Sede Sur and Almacén Sur, and only sees elsewhere', async () => {
    const { company, tree } = await northwind()
    const both = await addMember(company, {
      roles: [{ role: 'viewer' }, { role: 'admin', unitId: tree.sedeSur.id }],
    })
    const api = unitsApi(both.token, company.slug)

    for (const unit of [tree.sedeSur, tree.almacenSur])
      expect((await api.access(unit.id)).status).toBe(200)
    expect((await api.update(tree.almacenSur.id, { name: 'Almacén Central' })).status).toBe(200)
    await expectProblem(await api.update(tree.sedeSur.id, { name: 'Otra' }), FORBIDDEN)
    for (const unit of [tree.sedeNorte, tree.almacenNorte, tree.finanzas])
      await expectNoChange(both, { company, unit, tree })
  })

  it('the accesses of the units it only sees are a 404', async () => {
    const { company, tree } = await northwind()
    const both = await addMember(company, {
      roles: [{ role: 'viewer' }, { role: 'admin', unitId: tree.sedeSur.id }],
    })

    for (const unit of [tree.root, tree.sedeNorte, tree.almacenNorte, tree.finanzas])
      await expectProblem(await unitsApi(both.token, company.slug).access(unit.id), NOT_FOUND)
  })
})

describe('an admin of an inactive Sede Norte', () => {
  it('gets nothing from that access, not even in Almacén Norte: 403 as it sees people nowhere', async () => {
    const { owner, company, tree } = await northwind()
    const admin = await addMember(company, {
      roles: [{ role: 'viewer' }, { role: 'admin', unitId: tree.sedeNorte.id }],
    })
    expect(
      (await deactivateApi(owner.token, company.slug).deactivate(tree.sedeNorte.id)).status,
    ).toBe(200)
    const before = await shardUnits(company)

    for (const unit of [tree.sedeNorte, tree.almacenNorte])
      await expectProblem(await unitsApi(admin.token, company.slug).access(unit.id), FORBIDDEN)
    await expectProblem(
      await deactivateApi(admin.token, company.slug).reactivate(tree.almacenNorte.id),
      FORBIDDEN,
    )
    expect(await shardUnits(company)).toEqual(before)
  })
})

describe('a member of the root', () => {
  it('@id:companies-74-9 gets 403 for the accesses of any unit: the role sees them nowhere', async () => {
    const { company, tree } = await northwind()
    const member = await addMember(company, { roles: [{ role: 'member' }] })

    for (const unit of ALL(tree))
      await expectProblem(await unitsApi(member.token, company.slug).access(unit.id), FORBIDDEN)
  })

  it('gets 403 for every units write on every unit, and nothing changes', async () => {
    const { company, tree } = await northwind()
    const member = await addMember(company, { roles: [{ role: 'member' }] })
    const before = await shardUnits(company)

    for (const unit of ALL(tree))
      if (unit !== tree.root) await expectNoChange(member, { company, unit, tree })
    expect(await shardUnits(company)).toEqual(before)
  })
})

describe('the people of a listing, for an admin of Sede Norte', () => {
  // People whose every access lies outside Sede Norte's branch, and the names that would give them away.
  async function northwindWithPeople() {
    const { owner, company, tree } = await northwind()
    await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
      name: 'Bea Norte',
    })
    await addMember(company, {
      roles: [{ role: 'member', unitId: tree.almacenNorte.id }],
      name: 'Dani Norte',
    })
    await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeSur.id }],
      name: 'Carla Sur',
    })
    await addMember(company, {
      roles: [{ role: 'member', unitId: tree.almacenSur.id }],
      name: 'Alma Sur',
    })
    await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.finanzas.id }],
      name: 'Fina Finanzas',
    })
    const admin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
      name: 'Yo Norte',
    })

    return { owner, company, tree, admin }
  }

  const OUTSIDE = ['Carla Sur', 'Alma Sur', 'Fina Finanzas']

  it('@id:companies-74-21 the rows of Sede Norte’s branch carry their admins and people; the rest carry none', async () => {
    const { company, admin } = await northwindWithPeople()

    const units = await page(admin.token, company.slug)

    expect(
      rowNamed(units, 'Almacén Norte')
        .admins?.map((row) => row.name)
        .sort(),
    ).toEqual(['Bea Norte', 'Yo Norte'])
    for (const name of ['Northwind Logistics', 'Sede Sur', 'Almacén Sur', 'Finanzas']) {
      expect(rowNamed(units, name)).not.toHaveProperty('admins')
      expect(rowNamed(units, name)).not.toHaveProperty('people')
    }
  })

  it('@id:companies-74-21 the accesses of Almacén Norte list only people of the branch or above it', async () => {
    const { company, tree, admin } = await northwindWithPeople()

    const access = await (
      await unitsApi(admin.token, company.slug).access(tree.almacenNorte.id)
    ).json<UnitAccess>()

    expect(access.here.map((person) => person.name)).toEqual(['Dani Norte'])
    const everyone = [...access.here, ...access.above.map((row) => row.person)].map(
      (person) => person.name,
    )
    for (const name of OUTSIDE) expect(everyone).not.toContain(name)
  })

  it('@id:companies-74-21 no route of the units API lets a person of Sede Sur or Finanzas through', async () => {
    const { company, tree, admin } = await northwindWithPeople()
    const api = unitsApi(admin.token, company.slug)
    const units = deactivateApi(admin.token, company.slug)
    const outside = [tree.sedeSur, tree.almacenSur, tree.finanzas, tree.root]

    const answers = [
      await api.list(),
      await api.access(tree.sedeNorte.id),
      await api.access(tree.almacenNorte.id),
      await api.preview(tree.almacenNorte.id, tree.oficinaNorte.id),
      await units.preview(tree.almacenNorte.id),
      ...(await Promise.all(outside.map((unit) => api.access(unit.id)))),
      ...(await Promise.all(outside.map((unit) => units.preview(unit.id)))),
      ...(await Promise.all(outside.map((unit) => api.preview(unit.id, tree.sedeNorte.id)))),
      await api.preview(tree.almacenNorte.id, tree.sedeSur.id),
    ]

    for (const answer of answers) {
      const body = await answer.text()
      for (const name of OUTSIDE) expect(body).not.toContain(name)
    }
  })
})
