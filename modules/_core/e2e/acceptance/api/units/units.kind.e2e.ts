import { type APIRequestContext, expect, test } from '@playwright/test'
import { expectProblem, isStaging, made, ownNorthwind, sql } from './units.test-support'
import { snapshot, units, unitsApi } from './units.units-api.test-support'

// Ticket #617: the API answers a type of the core by its key and refuses one that cannot go there.

const MISPLACED = { status: 409, code: 'companies.unit_kind_misplaced' }

async function kindOf(api: APIRequestContext, { slug, id }: { slug: string; id: string }) {
  return (await units(api, slug)).find((unit) => unit.id === id)?.kind
}

async function kindsInUse(api: APIRequestContext, slug: string) {
  const response = await unitsApi(api, slug).list()
  expect(response.status()).toBe(200)

  return ((await response.json()) as { kinds: string[] }).kinds
}

test('@id:companies-617-2 a type of the core is answered by its key, whatever the language it was written in', async () => {
  const { owner, company } = await ownNorthwind()
  const { slug } = company
  const root = { slug, parentId: company.id }
  const written = [
    ['edificio', 'building'],
    ['BUILDING', 'building'],
    ['Edifici', 'building'],
    ['almacen', 'store'],
    ['store', 'store'],
    ['Departamento', 'Departamento'],
  ] as const

  for (const [kind, key] of written) {
    const id = await made(owner, { ...root, name: `Unidad ${kind}`, kind })
    expect(await kindOf(owner, { slug, id })).toBe(key)
  }

  // Each type in use once: the core's first, in their order, then the company's own.
  expect(await kindsInUse(owner, slug)).toEqual([
    'site',
    'area',
    'team',
    'building',
    'store',
    'Departamento',
  ])
})

test('@id:companies-617-2 a type stored by its name before the keys is answered, and counts for its place, as the key', async () => {
  test.skip(isStaging, 'the old value is written into the local database')
  const { owner, company, tree } = await ownNorthwind()
  const { slug } = company
  await sql('shard-1-local', `UPDATE core_units SET kind = 'Sede' WHERE id = '${tree.sedeNorte}'`)

  expect(await kindOf(owner, { slug, id: tree.sedeNorte })).toBe('site')
  expect(await kindsInUse(owner, slug)).toEqual(['site', 'area', 'team'])
  // A building goes inside a site, not inside a unit of any type.
  await made(owner, { slug, parentId: tree.sedeNorte, name: 'Nave 1', kind: 'Edificio' })
})

test('@id:companies-617-4 a type that cannot go there is refused on create and on update, and nothing is written', async () => {
  const { owner, company, tree } = await ownNorthwind()
  const { slug } = company
  const api = unitsApi(owner, slug)
  const before = await snapshot(owner, slug)

  for (const kind of ['Sede', 'site', 'SITE', 'seu']) {
    await expectProblem(
      await api.create({ parentId: tree.almacenNorte, name: 'Pasillo 1', kind }),
      MISPLACED,
    )
    await expectProblem(await api.update(tree.almacenNorte, { kind }), MISPLACED)
  }
  // A building does not go inside a team.
  await expectProblem(
    await api.create({ parentId: tree.finanzas, name: 'Nave 1', kind: 'Edificio' }),
    MISPLACED,
  )

  expect(await snapshot(owner, slug)).toEqual(before)
})

test('@id:companies-617-4 a site moved inside another unit keeps its type and can be renamed; once changed, it cannot go back', async () => {
  const { owner, company, tree } = await ownNorthwind()
  const { slug } = company
  const api = unitsApi(owner, slug)
  const id = tree.sedeSur

  // Moving does not look at the type.
  expect((await api.move(id, tree.almacenNorte)).status()).toBe(200)
  expect(await kindOf(owner, { slug, id })).toBe('site')

  expect((await api.update(id, { name: 'Sede Interior' })).status()).toBe(200)
  // The type it already has is no change.
  expect((await api.update(id, { kind: 'Sede' })).status()).toBe(200)
  const unit = (await units(owner, slug)).find((item) => item.id === id)
  expect(unit).toMatchObject({ name: 'Sede Interior', kind: 'site', parentId: tree.almacenNorte })

  expect((await api.update(id, { kind: 'Equipo' })).status()).toBe(200)
  await expectProblem(await api.update(id, { kind: 'Sede' }), MISPLACED)
  expect(await kindOf(owner, { slug, id })).toBe('team')
})
