import { expect, test } from '@playwright/test'
import { addMember, expectProblem, isStaging, ownCompany, ownNorthwind } from './units.test-support'
import { context, snapshot, units, unitsApi } from './units.units-api.test-support'

// Ticket #73: what the units API does when deactivating and reactivating. «Northwind Logistics» has Sede Norte
// (Almacén Norte, Oficina Norte), Sede Sur (Almacén Sur) and Finanzas, made through the API by their owner. The
// roles of other people are written into the local databases: no endpoint makes them yet.

const LOCAL_ONLY = 'the roles of other people are written into the local database'

// «Almacén Norte» is where one person has their only access, so deactivating «Sede Norte» takes it from them.
// Another person has it there and in Sede Sur, and the whole company ones keep theirs: neither loses anything.
async function northwindWithPeople() {
  const northwind = await ownNorthwind()
  const { company, tree } = northwind
  const onlyNorte = await addMember(company, [{ role: 'member', unitId: tree.almacenNorte }])
  const norteAndSur = await addMember(company, [
    { role: 'member', unitId: tree.almacenNorte },
    { role: 'member', unitId: tree.sedeSur },
  ])
  const wholeCompany = await addMember(company, [{ role: 'viewer', unitId: company.id }])

  return { ...northwind, onlyNorte, norteAndSur, wholeCompany }
}

const off = (items: { isActive: boolean; name: string }[]) =>
  items
    .filter((item) => !item.isActive)
    .map((item) => item.name)
    .sort()

test('@id:companies-73-13 deactivating Sede Norte counts its units and the people who lose the access, then turns the three off', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { owner, company, tree } = await northwindWithPeople()
  const { slug } = company
  const before = await snapshot(owner, slug)

  const preview = await unitsApi(owner, slug).deactivatePreview(tree.sedeNorte)

  expect(preview.status()).toBe(200)
  // The unit and the 2 units inside it; one person has the access only there.
  const { previewMark, ...counts } = await preview.json()
  expect(counts).toEqual({ units: 3, people: 1 })
  expect(previewMark).toMatch(/^[0-9a-f]{64}$/)
  expect(await snapshot(owner, slug)).toEqual(before)

  expect((await unitsApi(owner, slug).deactivate(tree.sedeNorte)).status()).toBe(200)

  const items = await units(owner, slug)
  expect(off(items)).toEqual(['Almacén Norte', 'Oficina Norte', 'Sede Norte'])
  const page = (await (await unitsApi(owner, slug).list()).json()) as { counts: { off: number } }
  expect(page.counts.off).toBe(3)
  // Nothing is deleted or moved: every unit is where it was, with its name.
  const place = ({ id, parentId, name, kind }: { [key: string]: unknown }) => ({
    id,
    parentId,
    name,
    kind,
  })
  expect(items.map(place).sort((a, b) => `${a.id}`.localeCompare(`${b.id}`))).toEqual(
    before.map(place).sort((a, b) => `${a.id}`.localeCompare(`${b.id}`)),
  )
})

test('@id:companies-73-13 a unit already off inside the branch is not counted again, and the counts of a leaf are its own', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { owner, company, tree } = await northwindWithPeople()
  const { slug } = company
  expect((await unitsApi(owner, slug).deactivate(tree.oficinaNorte)).status()).toBe(200)

  const sede = await unitsApi(owner, slug).deactivatePreview(tree.sedeNorte)
  const leaf = await unitsApi(owner, slug).deactivatePreview(tree.almacenNorte)

  expect(await sede.json()).toEqual({ units: 2, people: 1, previewMark: expect.any(String) })
  expect(await leaf.json()).toEqual({ units: 1, people: 1, previewMark: expect.any(String) })
})

test('@id:companies-73-14 reactivating Sede Norte turns on only that unit, and the units inside stay off', async () => {
  const { owner, company, tree } = await ownNorthwind()
  const { slug } = company
  expect((await unitsApi(owner, slug).deactivate(tree.sedeNorte)).status()).toBe(200)

  const response = await unitsApi(owner, slug).reactivate(tree.sedeNorte)

  expect(response.status()).toBe(200)
  expect(off(await units(owner, slug))).toEqual(['Almacén Norte', 'Oficina Norte'])
  // Each one is reactivated by itself.
  expect((await unitsApi(owner, slug).reactivate(tree.almacenNorte)).status()).toBe(200)
  expect(off(await units(owner, slug))).toEqual(['Oficina Norte'])
})

test('@id:companies-73-14 the access of the people comes back with the unit', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { owner, company, tree, onlyNorte } = await northwindWithPeople()
  const { slug } = company
  expect((await unitsApi(owner, slug).deactivate(tree.sedeNorte)).status()).toBe(200)
  await expectProblem(await unitsApi(onlyNorte, slug).list(), {
    status: 403,
    code: 'companies.no_access',
  })

  expect((await unitsApi(owner, slug).reactivate(tree.sedeNorte)).status()).toBe(200)
  expect((await unitsApi(owner, slug).reactivate(tree.almacenNorte)).status()).toBe(200)

  expect((await unitsApi(onlyNorte, slug).list()).status()).toBe(200)
})

test('@id:companies-73-15 a unit inside a deactivated one cannot be reactivated, nor anything created or moved inside it', async () => {
  const { owner, company, tree } = await ownNorthwind()
  const { slug } = company
  expect((await unitsApi(owner, slug).deactivate(tree.sedeNorte)).status()).toBe(200)
  const before = await snapshot(owner, slug)

  await expectProblem(await unitsApi(owner, slug).reactivate(tree.almacenNorte), {
    status: 409,
    code: 'companies.unit_inactive_parent',
  })
  await expectProblem(await unitsApi(owner, slug).reactivate(tree.oficinaNorte), {
    status: 409,
    code: 'companies.unit_inactive_parent',
  })
  await expectProblem(
    await unitsApi(owner, slug).create({ parentId: tree.sedeNorte, name: 'Nueva', kind: 'Área' }),
    { status: 409, code: 'companies.unit_inactive_parent' },
  )
  await expectProblem(await unitsApi(owner, slug).move(tree.almacenSur, tree.almacenNorte), {
    status: 409,
    code: 'companies.unit_inactive_parent',
  })

  expect(await snapshot(owner, slug)).toEqual(before)
})

test('@id:companies-73-20 whoever has no access left gets 403 no_access with the company name on every page, until it is reactivated', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { owner, company, tree, onlyNorte, norteAndSur, wholeCompany } = await northwindWithPeople()
  const { slug } = company
  expect((await unitsApi(onlyNorte, slug).list()).status()).toBe(200)

  expect((await unitsApi(owner, slug).deactivate(tree.almacenNorte)).status()).toBe(200)

  for (const answer of [await unitsApi(onlyNorte, slug).list(), await context(onlyNorte, slug)]) {
    await expectProblem(answer, { status: 403, code: 'companies.no_access' })
    expect(await answer.json()).toMatchObject({ company: 'Northwind Logistics' })
  }
  // Who keeps an access somewhere else, or on the whole company, goes on.
  expect((await unitsApi(norteAndSur, slug).list()).status()).toBe(200)
  expect((await context(wholeCompany, slug)).status()).toBe(200)
  expect((await context(owner, slug)).status()).toBe(200)

  expect((await unitsApi(owner, slug).reactivate(tree.almacenNorte)).status()).toBe(200)

  expect((await unitsApi(onlyNorte, slug).list()).status()).toBe(200)
  expect(await (await context(onlyNorte, slug)).json()).toMatchObject({
    name: 'Northwind Logistics',
  })
})

test('@id:companies-73-20 a person with no access at all still gets 404 for a company that is not theirs', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { company } = await northwindWithPeople()
  const contoso = await ownCompany('Contoso')

  await expectProblem(await context(contoso.owner, company.slug), {
    status: 404,
    code: 'companies.not_found',
  })
})
