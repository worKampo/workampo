import { expect, test } from '@playwright/test'
import {
  addMember,
  addNamedMember,
  expectProblem,
  isStaging,
  ownNorthwind,
  sql,
} from './units.test-support'
import { snapshot, units, unitsApi } from './units-api.test-support'

// Ticket #74: what each role may do through the units API, unit by unit, by the approved matrix. «Northwind
// Logistics» has Sede Norte (Almacén Norte, Oficina Norte), Sede Sur (Almacén Sur) and Finanzas, made through the
// API by their owner. The roles of other people are written into the local databases: no endpoint gives them yet.
// Outside the caller's branches, people and accesses do not exist (404); what the caller sees but their role
// cannot do is a 403.

const LOCAL_ONLY = 'the roles of other people are written into the local database'
const FORBIDDEN = { status: 403, code: 'companies.forbidden' }
const NOT_FOUND = { status: 404, code: 'companies.not_found' }

test('@id:companies-74-2 a viewer of the root sees the whole tree and gets 403 for every core action on every unit', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { owner, company, tree } = await ownNorthwind()
  const viewer = await addMember(company, [{ role: 'viewer', unitId: company.id }])
  const { slug } = company
  const api = unitsApi(viewer, slug)
  const before = await snapshot(owner, slug)

  expect(await units(viewer, slug)).toHaveLength(7)
  for (const unit of [company.id, ...Object.values(tree)])
    await expectProblem(await api.access(unit), FORBIDDEN)
  for (const unit of Object.values(tree)) {
    await expectProblem(await api.update(unit, { name: 'Otra' }), FORBIDDEN)
    await expectProblem(
      await api.create({ parentId: unit, name: 'Nueva', kind: 'Área' }),
      FORBIDDEN,
    )
    await expectProblem(await api.deactivatePreview(unit), FORBIDDEN)
    await expectProblem(await api.deactivate(unit), FORBIDDEN)
    await expectProblem(await api.reactivate(unit), FORBIDDEN)
  }
  await expectProblem(await api.move(tree.almacenNorte, tree.sedeSur), FORBIDDEN)
  await expectProblem(await api.preview(tree.almacenNorte, tree.sedeSur), FORBIDDEN)

  expect(await snapshot(owner, slug)).toEqual(before)
})

test('@id:companies-74-3 an admin only of Sede Norte manages people and units inside it, never Sede Norte, nothing in Sede Sur or Finanzas', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { owner, company, tree } = await ownNorthwind()
  const admin = await addMember(company, [{ role: 'admin', unitId: tree.sedeNorte }])
  const { slug } = company
  const api = unitsApi(admin, slug)

  for (const unit of [tree.sedeNorte, tree.almacenNorte, tree.oficinaNorte])
    expect((await api.access(unit)).status()).toBe(200)
  expect(
    (await api.create({ parentId: tree.sedeNorte, name: 'Almacén Este', kind: 'Área' })).status(),
  ).toBe(201)
  expect((await api.move(tree.almacenNorte, tree.oficinaNorte)).status()).toBe(200)
  expect((await api.deactivate(tree.oficinaNorte)).status()).toBe(200)
  const before = await snapshot(owner, slug)

  await expectProblem(await api.update(tree.sedeNorte, { name: 'Sede Central' }), FORBIDDEN)
  await expectProblem(await api.deactivate(tree.sedeNorte), FORBIDDEN)
  for (const unit of [tree.sedeSur, tree.almacenSur, tree.finanzas]) {
    await expectProblem(await api.update(unit, { name: 'Otra' }), FORBIDDEN)
    await expectProblem(
      await api.create({ parentId: unit, name: 'Fuera', kind: 'Área' }),
      FORBIDDEN,
    )
    await expectProblem(await api.deactivate(unit), FORBIDDEN)
    await expectProblem(await api.access(unit), NOT_FOUND)
  }

  expect(await snapshot(owner, slug)).toEqual(before)
})

test('@id:companies-74-8 an admin only of Sede Norte gets 404 for the accesses of Sede Sur and 403 for changing it', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { company, tree } = await ownNorthwind()
  const admin = await addMember(company, [{ role: 'admin', unitId: tree.sedeNorte }])
  const api = unitsApi(admin, company.slug)
  const unknown = await api.access(crypto.randomUUID())

  const sedeSur = await api.access(tree.sedeSur)

  await expectProblem(sedeSur, NOT_FOUND)
  // The same answer as a unit that does not exist.
  expect(await sedeSur.text()).toBe(await unknown.text())
  await expectProblem(await api.update(tree.sedeSur, { name: 'Otra' }), FORBIDDEN)
})

for (const role of ['member', 'viewer'] as const)
  test(`@id:companies-74-9 a ${role} of the root gets 403 for the accesses of any unit`, async () => {
    test.skip(isStaging, LOCAL_ONLY)
    const { company, tree } = await ownNorthwind()
    const reader = await addMember(company, [{ role, unitId: company.id }])

    for (const unit of [company.id, ...Object.values(tree)])
      await expectProblem(await unitsApi(reader, company.slug).access(unit), FORBIDDEN)
  })

test('@id:companies-74-10 an admin of Sede Norte whose access is removed loses it on the next request, with the session open', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { company, tree } = await ownNorthwind()
  const { api: admin, memberId } = await addNamedMember(company, {
    roles: [
      { role: 'viewer', unitId: company.id },
      { role: 'admin', unitId: tree.sedeNorte },
    ],
    name: 'Bea',
  })
  const api = unitsApi(admin, company.slug)
  expect((await api.access(tree.almacenNorte)).status()).toBe(200)

  await sql(
    'shard-1-local',
    `DELETE FROM core_assignments WHERE member_id = '${memberId}' AND unit_id = '${tree.sedeNorte}'`,
  )

  await expectProblem(await api.access(tree.almacenNorte), FORBIDDEN)
  await expectProblem(await api.update(tree.almacenNorte, { name: 'Almacén Central' }), FORBIDDEN)
  expect((await api.list()).status()).toBe(200)
})

test('@id:companies-74-21 an admin only of Sede Norte gets the people and accesses of its branch, and nobody of Sede Sur or Finanzas through any route', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { company, tree } = await ownNorthwind()
  await addNamedMember(company, {
    roles: [{ role: 'member', unitId: tree.almacenNorte }],
    name: 'Dani Norte',
  })
  const outside = ['Carla Sur', 'Alma Sur', 'Fina Finanzas']
  await addNamedMember(company, {
    roles: [{ role: 'admin', unitId: tree.sedeSur }],
    name: 'Carla Sur',
  })
  await addNamedMember(company, {
    roles: [{ role: 'member', unitId: tree.almacenSur }],
    name: 'Alma Sur',
  })
  await addNamedMember(company, {
    roles: [{ role: 'admin', unitId: tree.finanzas }],
    name: 'Fina Finanzas',
  })
  const { api: admin } = await addNamedMember(company, {
    roles: [{ role: 'admin', unitId: tree.sedeNorte }],
    name: 'Yo Norte',
  })
  const api = unitsApi(admin, company.slug)

  const almacenNorte = await api.access(tree.almacenNorte)
  expect(almacenNorte.status()).toBe(200)
  const access = (await almacenNorte.json()) as { here: { name: string | null }[] }
  expect(access.here.map((person) => person.name)).toEqual(['Dani Norte'])
  const rows = await units(admin, company.slug)
  for (const row of rows.filter((item) =>
    [tree.sedeSur, tree.almacenSur, tree.finanzas].includes(item.id),
  ))
    expect(row).not.toHaveProperty('admins')

  const answers = [
    await api.list(),
    await api.access(tree.sedeNorte),
    await api.preview(tree.almacenNorte, tree.oficinaNorte),
    await api.deactivatePreview(tree.almacenNorte),
  ]
  for (const unit of [tree.sedeSur, tree.almacenSur, tree.finanzas, company.id]) {
    answers.push(await api.access(unit))
    answers.push(await api.deactivatePreview(unit))
    answers.push(await api.preview(unit, tree.sedeNorte))
  }
  for (const answer of answers) {
    const body = await answer.text()
    for (const name of outside) expect(body).not.toContain(name)
  }
  for (const unit of [tree.sedeSur, tree.almacenSur, tree.finanzas])
    await expectProblem(await api.access(unit), NOT_FOUND)
})
