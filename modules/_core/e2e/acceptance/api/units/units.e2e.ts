import { expect, test } from '@playwright/test'
import {
  addMember,
  expectProblem,
  isStaging,
  made,
  ownCompany,
  ownNorthwind,
  sql,
} from './units.test-support'
import { snapshot, units, unitsApi } from './units.units-api.test-support'

// Ticket #73: what the units API (/api/t/:slug/units) does and refuses. «Northwind Logistics» has Sede Norte
// (Almacén Norte, Oficina Norte), Sede Sur (Almacén Sur) and Finanzas, made through the API by their owner. The
// roles of other people, and an inactive unit, are written into the local databases: no endpoint makes them yet.

const LOCAL_ONLY = 'the roles of other people are written into the local database'

test('@id:companies-73-3 a retry of the same create gives the same unit and the tree has it once', async () => {
  const { owner, company } = await ownNorthwind()
  const { slug } = company
  const key = crypto.randomUUID()
  const body = { parentId: company.id, name: 'Almacén Este', kind: 'Área' }

  const first = await unitsApi(owner, slug).create(body, key)
  const retry = await unitsApi(owner, slug).create(body, key)

  expect(first.status()).toBe(201)
  expect(retry.status()).toBe(201)
  const created = (await first.json()) as { id: string; code: string }
  expect(await retry.json()).toMatchObject({ id: created.id, code: created.code })
  const same = (await units(owner, slug)).filter((item) => item.name === 'Almacén Este')
  expect(same).toHaveLength(1)
})

test('@id:companies-73-11 two crossed moves at once: only one applies and the tree has no cycle', async () => {
  const { owner, company, tree } = await ownNorthwind()

  // Sent together, as two open screens would.
  const answers = await Promise.all([
    unitsApi(owner, company.slug).move(tree.sedeNorte, tree.sedeSur),
    unitsApi(owner, company.slug).move(tree.sedeSur, tree.sedeNorte),
  ])

  expect(answers.map((answer) => answer.status()).sort()).toEqual([200, 409])
  const refused = answers.find((answer) => answer.status() === 409)
  expect(await refused?.json()).toMatchObject({ code: 'companies.unit_move_cycle' })
  const items = await units(owner, company.slug)
  const parentOf = new Map(items.map((item) => [item.id, item.parentId]))
  // Every unit reaches the company by its parents, in fewer steps than there are units.
  for (const item of items) {
    let at: string | null | undefined = item.id
    let steps = 0
    while (at && at !== company.id && steps <= items.length) {
      at = parentOf.get(at)
      steps++
    }
    expect(at).toBe(company.id)
  }
  const norteInSur = parentOf.get(tree.sedeNorte) === tree.sedeSur
  const surInNorte = parentOf.get(tree.sedeSur) === tree.sedeNorte
  expect(norteInSur !== surInNorte).toBe(true)
})

test('@id:companies-73-12 a cycle, a place that is inactive and two siblings with one name are refused and change nothing', async () => {
  test.skip(isStaging, 'an inactive unit is made in the local database')
  const { owner, company, tree } = await ownNorthwind()
  const { slug } = company
  const archivo = await made(owner, { slug, parentId: company.id, name: 'Archivo', kind: 'Sede' })
  await sql('shard-1-local', `UPDATE core_units SET is_active = 0 WHERE id = '${archivo}'`)
  const before = await snapshot(owner, slug)

  await expectProblem(await unitsApi(owner, slug).move(tree.sedeNorte, tree.almacenNorte), {
    status: 409,
    code: 'companies.unit_move_cycle',
  })
  await expectProblem(
    await unitsApi(owner, slug).create({ parentId: archivo, name: 'Estantería', kind: 'Área' }),
    { status: 409, code: 'companies.unit_inactive_parent' },
  )
  await expectProblem(await unitsApi(owner, slug).move(tree.almacenNorte, archivo), {
    status: 409,
    code: 'companies.unit_inactive_parent',
  })
  await expectProblem(
    await unitsApi(owner, slug).create({
      parentId: tree.sedeNorte,
      name: 'ALMACÉN NORTE',
      kind: 'Área',
    }),
    { status: 409, code: 'companies.unit_name_taken' },
  )
  await expectProblem(
    await unitsApi(owner, slug).update(tree.oficinaNorte, { name: 'almacén norte' }),
    {
      status: 409,
      code: 'companies.unit_name_taken',
    },
  )
  expect(await snapshot(owner, slug)).toEqual(before)

  // Moving next to a sibling with the same name.
  await made(owner, { slug, parentId: tree.sedeSur, name: 'Oficina Norte', kind: 'Área' })
  const withTwin = await snapshot(owner, slug)
  await expectProblem(await unitsApi(owner, slug).move(tree.oficinaNorte, tree.sedeSur), {
    status: 409,
    code: 'companies.unit_name_taken',
  })

  expect(await snapshot(owner, slug)).toEqual(withTwin)
})

test('@id:companies-73-16 the company, the root, is neither renamed, moved nor deactivated through the API', async () => {
  const { owner, company, tree } = await ownNorthwind()
  const before = await snapshot(owner, company.slug)

  await expectProblem(await unitsApi(owner, company.slug).update(company.id, { name: 'Otra' }), {
    status: 403,
    code: 'companies.forbidden',
  })
  await expectProblem(await unitsApi(owner, company.slug).update(company.id, { kind: 'Sede' }), {
    status: 403,
    code: 'companies.forbidden',
  })
  await expectProblem(await unitsApi(owner, company.slug).move(company.id, tree.sedeSur), {
    status: 403,
    code: 'companies.forbidden',
  })
  await expectProblem(await unitsApi(owner, company.slug).deactivate(company.id), {
    status: 403,
    code: 'companies.forbidden',
  })
  await expectProblem(await unitsApi(owner, company.slug).deactivatePreview(company.id), {
    status: 403,
    code: 'companies.forbidden',
  })
  await expectProblem(await unitsApi(owner, company.slug).reactivate(company.id), {
    status: 403,
    code: 'companies.forbidden',
  })

  expect(await snapshot(owner, company.slug)).toEqual(before)
  expect((await units(owner, company.slug))[0]).toMatchObject({
    id: company.id,
    parentId: null,
    name: 'Northwind Logistics',
  })
})

for (const role of ['member', 'viewer'] as const) {
  test(`@id:companies-73-17 a ${role} reads the tree without accesses and gets 403 for every change and every access`, async () => {
    test.skip(isStaging, LOCAL_ONLY)
    const { owner, company, tree } = await ownNorthwind()
    const reader = await addMember(company, [{ role, unitId: company.id }])
    const { slug } = company
    const before = await snapshot(owner, slug)

    const items = await units(reader, slug)
    expect(items).toHaveLength(7)
    for (const item of items) expect(item).not.toHaveProperty('admins')
    const forbidden = { status: 403, code: 'companies.forbidden' }
    await expectProblem(
      await unitsApi(reader, slug).create({
        parentId: tree.sedeNorte,
        name: 'Nueva',
        kind: 'Área',
      }),
      forbidden,
    )
    await expectProblem(
      await unitsApi(reader, slug).update(tree.almacenNorte, { name: 'Otra' }),
      forbidden,
    )
    await expectProblem(
      await unitsApi(reader, slug).update(tree.almacenNorte, { kind: 'Otra' }),
      forbidden,
    )
    await expectProblem(
      await unitsApi(reader, slug).move(tree.almacenNorte, tree.sedeSur),
      forbidden,
    )
    await expectProblem(
      await unitsApi(reader, slug).preview(tree.almacenNorte, tree.sedeSur),
      forbidden,
    )
    await expectProblem(await unitsApi(reader, slug).access(tree.sedeNorte), forbidden)
    await expectProblem(await unitsApi(reader, slug).deactivatePreview(tree.sedeNorte), forbidden)
    await expectProblem(await unitsApi(reader, slug).deactivate(tree.almacenNorte), forbidden)
    await expectProblem(await unitsApi(reader, slug).reactivate(tree.almacenNorte), forbidden)

    expect(await snapshot(owner, slug)).toEqual(before)
  })
}

test('@id:companies-73-18 an admin of Sede Norte changes inside it, never Sede Norte, nothing outside, and sees only its accesses', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { owner, company, tree } = await ownNorthwind()
  const admin = await addMember(company, [{ role: 'admin', unitId: tree.sedeNorte }])
  const { slug } = company
  const forbidden = { status: 403, code: 'companies.forbidden' }

  expect(
    (
      await unitsApi(admin, slug).create({
        parentId: tree.sedeNorte,
        name: 'Almacén Este',
        kind: 'Área',
      })
    ).status(),
  ).toBe(201)
  expect(
    (await unitsApi(admin, slug).update(tree.almacenNorte, { name: 'Almacén Central' })).status(),
  ).toBe(200)
  expect((await unitsApi(admin, slug).move(tree.almacenNorte, tree.oficinaNorte)).status()).toBe(
    200,
  )
  expect((await unitsApi(admin, slug).access(tree.sedeNorte)).status()).toBe(200)
  expect((await unitsApi(admin, slug).access(tree.oficinaNorte)).status()).toBe(200)
  // Deactivates and reactivates inside Sede Norte, and sees what it would change.
  expect((await unitsApi(admin, slug).deactivatePreview(tree.oficinaNorte)).status()).toBe(200)
  expect((await unitsApi(admin, slug).deactivate(tree.oficinaNorte)).status()).toBe(200)
  expect((await unitsApi(admin, slug).reactivate(tree.oficinaNorte)).status()).toBe(200)
  const before = await snapshot(owner, slug)

  await expectProblem(
    await unitsApi(admin, slug).update(tree.sedeNorte, { name: 'Sede Central' }),
    forbidden,
  )
  await expectProblem(await unitsApi(admin, slug).move(tree.sedeNorte, tree.finanzas), forbidden)
  await expectProblem(
    await unitsApi(admin, slug).create({ parentId: company.id, name: 'Fuera', kind: 'Sede' }),
    forbidden,
  )
  await expectProblem(
    await unitsApi(admin, slug).create({ parentId: tree.sedeSur, name: 'Fuera', kind: 'Área' }),
    forbidden,
  )
  await expectProblem(await unitsApi(admin, slug).move(tree.almacenNorte, tree.sedeSur), forbidden)
  await expectProblem(await unitsApi(admin, slug).update(tree.sedeSur, { name: 'Otra' }), forbidden)
  await expectProblem(
    await unitsApi(admin, slug).update(tree.finanzas, { kind: 'Otra' }),
    forbidden,
  )
  await expectProblem(await unitsApi(admin, slug).move(tree.almacenSur, tree.finanzas), forbidden)
  // Decision 3 of #74: the accesses of a unit outside the branch do not exist for the caller.
  const notFound = { status: 404, code: 'companies.not_found' }
  await expectProblem(await unitsApi(admin, slug).access(tree.sedeSur), notFound)
  await expectProblem(await unitsApi(admin, slug).access(tree.finanzas), notFound)
  await expectProblem(await unitsApi(admin, slug).deactivatePreview(tree.sedeNorte), forbidden)
  await expectProblem(await unitsApi(admin, slug).deactivate(tree.sedeNorte), forbidden)
  await expectProblem(await unitsApi(admin, slug).deactivatePreview(tree.sedeSur), forbidden)
  await expectProblem(await unitsApi(admin, slug).deactivate(tree.sedeSur), forbidden)
  await expectProblem(await unitsApi(admin, slug).deactivate(tree.almacenSur), forbidden)
  await expectProblem(await unitsApi(admin, slug).deactivate(tree.finanzas), forbidden)
  await expectProblem(await unitsApi(admin, slug).reactivate(tree.sedeSur), forbidden)

  expect(await snapshot(owner, slug)).toEqual(before)
})

for (const address of ['Northwind Logistics', 'Contoso'] as const) {
  test(`@id:companies-73-19 a unit of Contoso, asked through the address of ${address}, is a 404`, async () => {
    const northwind = await ownNorthwind()
    const contoso = await ownCompany('Contoso')
    const contosoNorte = await made(contoso.owner, {
      slug: contoso.company.slug,
      parentId: contoso.company.id,
      name: 'Contoso Norte',
      kind: 'Sede',
    })
    const api = northwind.owner
    const slug = address === 'Contoso' ? contoso.company.slug : northwind.company.slug
    const before = await snapshot(contoso.owner, contoso.company.slug)
    const notFound = { status: 404, code: 'companies.not_found' }

    await expectProblem(await unitsApi(api, slug).access(contosoNorte), notFound)
    await expectProblem(
      await unitsApi(api, slug).preview(contosoNorte, contoso.company.id),
      notFound,
    )
    await expectProblem(
      await unitsApi(api, slug).update(contosoNorte, { name: 'Robada' }),
      notFound,
    )
    await expectProblem(
      await unitsApi(api, slug).move(contosoNorte, northwind.tree.sedeSur),
      notFound,
    )
    await expectProblem(
      await unitsApi(api, slug).create({ parentId: contosoNorte, name: 'Intrusa', kind: 'Área' }),
      notFound,
    )
    await expectProblem(await unitsApi(api, slug).deactivatePreview(contosoNorte), notFound)
    await expectProblem(await unitsApi(api, slug).deactivate(contosoNorte), notFound)
    await expectProblem(await unitsApi(api, slug).reactivate(contosoNorte), notFound)

    expect(await snapshot(contoso.owner, contoso.company.slug)).toEqual(before)
    expect(
      (await unitsApi(contoso.owner, contoso.company.slug).access(contosoNorte)).status(),
    ).toBe(200)
  })
}
