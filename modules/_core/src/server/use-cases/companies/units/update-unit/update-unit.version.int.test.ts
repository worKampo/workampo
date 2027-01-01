import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { entriesOf } from '../../history/history.test-support'
import { change, undone } from '../../history/undo-change/undo-change.test-support'
import { deactivateApi } from '../deactivate-unit/deactivate-unit.test-support'
import {
  ampleLimit,
  asCaller,
  byUser,
  raceBefore,
  type ShardUnit,
  shardUnits,
} from '../units.shard.test-support'
import {
  addMember,
  type Company,
  insertUnit,
  ownCompany,
  page,
  rowNamed,
  seedNorthwind,
  type UnitRow,
  unitsApi,
} from '../units.test-support'
import { updateUnit } from './update-unit.logic'

// Ticket #548: a unit has a version, one more with each change of it, and a change that says an older one is refused
// without writing anything. Without it, the last one wins, as before.

const STALE = { status: 409, code: 'companies.stale_version' }
const UPDATE = /^update "core_unit"/i

async function example() {
  const { owner, company } = await ownCompany()
  const tree = await seedNorthwind(company)

  return { owner, company, tree, api: unitsApi(owner.token, company.slug) }
}

const stored = async (company: Company, id: string) =>
  (await shardUnits(company)).find((unit) => unit.id === id) as ShardUnit

const entries = async (company: Company) => (await entriesOf(company.id)).length

describe('the version of a unit', () => {
  it('@id:companies-548-1 the list brings it, a change answers the next one and that one is good for another change', async () => {
    const { owner, company, tree, api } = await example()
    const row = rowNamed(await page(owner.token, company.slug), 'Finanzas')
    expect(row.version).toBe(1)

    const first = await api.update(tree.finanzas.id, { name: 'Caja', version: row.version })
    const { version } = await first.json<UnitRow>()
    const second = await api.update(tree.finanzas.id, { kind: 'Área', version })

    expect(version).toBe(2)
    expect(second.status).toBe(200)
    expect(await second.json()).toMatchObject({ name: 'Caja', kind: 'area', version: 3 })
  })

  it('@id:companies-548-2 a change on an older one is refused, with no row and no history written', async () => {
    const { company, tree, api } = await example()
    const { id } = tree.finanzas
    await api.update(id, { name: 'Norte 2', version: 1 })
    const before = { unit: await stored(company, id), entries: await entries(company) }

    await expectProblem(await api.update(id, { name: 'Finca Norte', version: 1 }), STALE)

    expect({ unit: await stored(company, id), entries: await entries(company) }).toEqual(before)
  })

  it('@id:companies-548-2 two changes at once on the same one: one is saved and the other refused', async () => {
    const { company, tree, api } = await example()
    const { id } = tree.finanzas
    const before = await entries(company)

    const answers = await Promise.all(
      ['Norte 2', 'Finca Norte'].map((name) => api.update(id, { name, version: 1 })),
    )

    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409])
    expect(await answers.find(({ status }) => status === 409)?.json()).toMatchObject({
      code: STALE.code,
    })
    expect((await stored(company, id)).version).toBe(2)
    expect(await entries(company)).toBe(before + 1)
  })

  it('@id:companies-548-2 another change between the check and the write: refused, nothing written', async () => {
    const { owner, company, tree, api } = await example()
    const { id } = tree.finanzas
    const racing = raceBefore(UPDATE, () => api.update(id, { kind: 'Área' }))

    await expect(
      updateUnit(racing, {
        ...(await asCaller(company, owner.userId)),
        by: byUser(owner.userId),
        limit: ampleLimit,
        id,
        input: { name: 'Finca Norte', version: 1 },
      }),
    ).rejects.toMatchObject({ code: STALE.code })
    expect(await stored(company, id)).toMatchObject({ name: 'Finanzas', version: 2 })
  })

  it('@id:companies-548-3 the value someone else just put is no conflict, no new version and no second entry', async () => {
    const { company, tree, api } = await example()
    const { id } = tree.finanzas
    await api.update(id, { name: 'Norte 2', version: 1 })
    const before = await entries(company)

    const response = await api.update(id, { name: 'Norte 2', version: 1 })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ version: 2, changes: [] })
    expect(await entries(company)).toBe(before)
  })

  it('@id:companies-548-4 without it, the last one wins as before', async () => {
    const { company, tree, api } = await example()
    await api.update(tree.finanzas.id, { name: 'Norte 2' })

    expect((await api.update(tree.finanzas.id, { name: 'Finca Norte' })).status).toBe(200)
    expect(await stored(company, tree.finanzas.id)).toMatchObject({
      name: 'Finca Norte',
      version: 3,
    })
  })

  it('@id:companies-548-5 moving, deactivating, reactivating and undoing count; a unit only carried by a move does not', async () => {
    const { owner, company, tree, api } = await example()
    const who = { person: owner, company }
    const activation = deactivateApi(owner.token, company.slug)
    const versions = async () => ({
      sede: (await stored(company, tree.sedeNorte.id)).version,
      inside: (await stored(company, tree.almacenNorte.id)).version,
    })

    expect((await api.move(tree.sedeNorte.id, tree.sedeSur.id)).status).toBe(200)
    expect(await versions()).toEqual({ sede: 2, inside: 1 })
    expect((await activation.deactivate(tree.sedeNorte.id)).status).toBe(200)
    expect(await versions()).toEqual({ sede: 3, inside: 2 })
    expect((await activation.reactivate(tree.sedeNorte.id)).status).toBe(200)
    expect(await versions()).toEqual({ sede: 4, inside: 2 })
    await undone(who, await change(who, { id: tree.sedeNorte.id, name: 'Centro' }))
    expect(await versions()).toEqual({ sede: 6, inside: 2 })
  })

  it('@id:companies-548-6 the other refusals come first: no permission, and a name already taken', async () => {
    const { company, tree, api } = await example()
    const reader = await addMember(company, { roles: [{ role: 'viewer' }] })
    await api.update(tree.almacenNorte.id, { kind: 'Equipo' })

    await expectProblem(
      await unitsApi(reader.token, company.slug).update(tree.almacenNorte.id, {
        name: 'Otro',
        version: 1,
      }),
      { status: 403, code: 'companies.forbidden' },
    )
    await expectProblem(
      await api.update(tree.almacenNorte.id, { name: 'Oficina Norte', version: 1 }),
      { status: 409, code: 'companies.unit_name_taken' },
    )
  })

  for (const [what, body] of [
    ['only the version', { version: 1 }],
    ['a field that does not exist', { name: 'Otro', colour: 'red' }],
    ['a version that is no number', { name: 'Otro', version: '1' }],
  ] as const)
    it(`@id:companies-548-7 a change with ${what} is refused`, async () => {
      const { tree, api } = await example()

      await expectProblem(await api.update(tree.finanzas.id, body), {
        status: 400,
        code: 'companies.invalid_request',
      })
    })

  it('@id:companies-548-5 a new unit is born at 1', async () => {
    const { company, tree, api } = await example()
    const unit = await insertUnit(company, { name: 'Taller', kind: 'Sede', parent: tree.root })
    const response = await api.create({ name: 'Caja', kind: 'team', parentId: company.id })

    expect((await stored(company, unit.id)).version).toBe(1)
    expect(response.status).toBe(201)
    expect(await response.json()).toMatchObject({ version: 1 })
  })
})
