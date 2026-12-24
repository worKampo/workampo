import { env } from 'cloudflare:workers'
import { sha256Hex } from '@workampo/server/crypto/sha256-hex'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { unitEntries } from '../history/history.test-support'
import { shardUnits } from './units.shard.test-support'
import {
  type Company,
  insertUnit,
  ownCompany,
  page,
  rowNamed,
  seedNorthwind,
  type UnitRow,
  unitsApi,
} from './units.test-support'

// Ticket #617: a unit keeps the key of a core type or the text of an own one, and a core type goes only where it can.
// The seed stores its types by their name, as the rows written before the keys.

const MISPLACED = { status: 409, code: 'companies.unit_kind_misplaced' }

const storedKind = async (company: Company, id: string) =>
  (await shardUnits(company)).find((unit) => unit.id === id)?.kind

async function northwind() {
  const { owner, company } = await ownCompany()
  const tree = await seedNorthwind(company)

  return { owner, company, tree, units: unitsApi(owner.token, company.slug) }
}

describe('the type of a unit', () => {
  it.each([
    ['edificio', 'building'],
    [' MAGATZEM ', 'store'],
    ['site', 'site'],
    ['Zona', 'Zona'],
  ])(
    '@id:companies-617-2 a unit created with «%s» is stored and answered as «%s»',
    async (kind, key) => {
      const { company, units } = await northwind()

      const response = await units.create({ parentId: company.id, name: 'Oficina Central', kind })

      expect(response.status).toBe(201)
      const created = await response.json<UnitRow>()
      expect(created.kind).toBe(key)
      expect(await storedKind(company, created.id)).toBe(key)
    },
  )

  it('@id:companies-617-2 a creation sent before the keys, with its type by name, gives its unit when it is sent again', async () => {
    const { owner, company, units } = await northwind()
    const body = { parentId: company.id, name: 'Oficina Central', kind: 'Edificio' }
    const key = crypto.randomUUID()
    const first = await (await units.create(body, key)).json<UnitRow>()
    // As the version before the keys wrote it.
    const hash = await sha256Hex(
      JSON.stringify([owner.userId, body.parentId, body.name, body.kind]),
    )
    await env.DB_SHARD_1.prepare('UPDATE core_units SET kind = ?, body_hash = ? WHERE id = ?')
      .bind(body.kind, hash, first.id)
      .run()

    const again = await units.create(body, key)

    expect(again.status).toBe(201)
    expect(await again.json<UnitRow>()).toMatchObject({ id: first.id, kind: 'building' })
  })

  it('@id:companies-617-2 a row stored by its name reads as its key, once among the types in use', async () => {
    const { owner, company, tree, units } = await northwind()
    expect(await storedKind(company, tree.sedeNorte.id)).toBe('Sede')
    await units.create({ parentId: company.id, name: 'Sede Este', kind: 'Sede' })
    await units.create({ parentId: company.id, name: 'Muelle', kind: 'Zona' })

    const list = await page(owner.token, company.slug)

    expect(rowNamed(list, 'Sede Norte').kind).toBe('site')
    expect(rowNamed(list, 'Sede Este').kind).toBe('site')
    expect(list.kinds).toEqual(['site', 'area', 'team', 'Zona'])
  })

  it('@id:companies-617-2 saving the type a row stored by its name already has writes nothing, nor when it is renamed', async () => {
    const { company, tree, units } = await northwind()
    const { id } = tree.sedeNorte

    expect((await units.update(id, { kind: 'site' })).status).toBe(200)
    expect(await unitEntries(company)).toEqual([])

    expect((await units.update(id, { name: 'Sede Central', kind: 'Site' })).status).toBe(200)
    expect((await unitEntries(company)).map(({ action }) => action)).toEqual(['core.units.renamed'])
    expect(await storedKind(company, id)).toBe('Sede')
  })

  it.each([
    ['a site inside a unit', 'Sede'],
    ['a building inside a team', 'Edificio'],
  ])(
    '@id:companies-617-4 %s is refused on create and on update, with nothing written',
    async (_, kind) => {
      const { company, tree, units } = await northwind()
      const inside = await insertUnit(company, {
        name: 'Turno 1',
        kind: 'Zona',
        parent: tree.finanzas,
      })
      const before = await shardUnits(company)

      await expectProblem(
        await units.create({ parentId: tree.finanzas.id, name: 'Nave', kind }),
        MISPLACED,
      )
      // With a name that would be valid by itself: neither of the two is written.
      await expectProblem(await units.update(inside.id, { name: 'Turno 2', kind }), MISPLACED)

      expect(await shardUnits(company)).toEqual(before)
      expect(await unitEntries(company)).toEqual([])
    },
  )

  it('@id:companies-617-4 a building goes inside a site stored by its name', async () => {
    const { tree, units } = await northwind()

    const response = await units.create({
      parentId: tree.sedeNorte.id,
      name: 'Nave 1',
      kind: 'Edificio',
    })

    expect(response.status).toBe(201)
  })

  it('@id:companies-617-4 a unit already where its type cannot go is renamed, and keeps it until it changes', async () => {
    const { company, tree, units } = await northwind()
    const { id } = await insertUnit(company, {
      name: 'Sede Interior',
      kind: 'site',
      parent: tree.almacenNorte,
    })

    expect((await units.update(id, { name: 'Sede Dentro', kind: 'Sede' })).status).toBe(200)
    expect(await storedKind(company, id)).toBe('site')
    expect((await units.update(id, { kind: 'Equipo' })).status).toBe(200)
    await expectProblem(await units.update(id, { kind: 'Sede' }), MISPLACED)
  })
})
