import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { unitTreeRepo } from '../../_repo/units/unit-tree.d1.repo'
import {
  ampleLimit,
  asCaller,
  byUser,
  expectConsistentTree,
  raceBefore,
  shardUnits,
} from '../units.shard.test-support'
import { insertUnit, ownCompany, seedNorthwind, unitsApi } from '../units.test-support'
import { moveUnit } from './move-unit.logic'
import { previewMove } from './move-unit.preview.logic'

// Ticket #73, E11: two people move, at the same time, Sede Norte into Sede Sur and Sede Sur into Sede Norte.
// Each move checks the paths it read inside its own batch, so the second finds them changed and writes nothing:
// one applies, the other is refused, and the tree keeps no cycle. Several rounds, so the two requests interleave
// in more than one order.

const ROUNDS = 5
const UPDATE = /^update "core_units"/i

describe('two crossed moves at once', () => {
  it('@id:companies-73-11 only one applies, the other is refused, and the tree has no cycle', async () => {
    for (let round = 0; round < ROUNDS; round++) {
      const { owner, company } = await ownCompany()
      const tree = await seedNorthwind(company)

      const answers = await Promise.all([
        unitsApi(owner.token, company.slug).move(tree.sedeNorte.id, tree.sedeSur.id),
        unitsApi(owner.token, company.slug).move(tree.sedeSur.id, tree.sedeNorte.id),
      ])

      expect(answers.map((answer) => answer.status).sort()).toEqual([200, 409])
      const refused = answers.find((answer) => answer.status === 409)
      expect(await refused?.json()).toMatchObject({ code: 'companies.unit_move_cycle' })
      const units = await shardUnits(company)
      expectConsistentTree(units)
      const parentOf = (id: string) => units.find((unit) => unit.id === id)?.parent_id
      const norteInSur = parentOf(tree.sedeNorte.id) === tree.sedeSur.id
      const surInNorte = parentOf(tree.sedeSur.id) === tree.sedeNorte.id
      expect(norteInSur !== surInNorte).toBe(true)
      // What each one held went with it.
      const almacenNorte = units.find((unit) => unit.id === tree.almacenNorte.id)
      const almacenSur = units.find((unit) => unit.id === tree.almacenSur.id)
      expect(
        almacenNorte?.path.startsWith(units.find((u) => u.id === tree.sedeNorte.id)?.path ?? '-'),
      ).toBe(true)
      expect(
        almacenSur?.path.startsWith(units.find((u) => u.id === tree.sedeSur.id)?.path ?? '-'),
      ).toBe(true)
    }
  })

  it('@id:companies-73-11 the same move sent twice at once applies once and leaves the tree whole', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)

    const answers = await Promise.all([
      unitsApi(owner.token, company.slug).move(tree.almacenNorte.id, tree.sedeSur.id),
      unitsApi(owner.token, company.slug).move(tree.almacenNorte.id, tree.sedeSur.id),
    ])

    // The second finds it already there (the same place) or finds the paths it read changed: refused either way.
    const statuses = answers.map((answer) => answer.status).sort()
    expect(statuses[0]).toBe(200)
    expect([400, 409]).toContain(statuses[1])
    const units = await shardUnits(company)
    expectConsistentTree(units)
    expect(units.find((unit) => unit.id === tree.almacenNorte.id)?.parent_id).toBe(tree.sedeSur.id)
  })
})

// E4 and E12: the move checks, in its own write, that no unit under the target holds the unit's name as the
// row has it then, so a sibling that arrives or a rename between the check and the move never leaves twins.
describe('a move while the name is taken', () => {
  it('@id:companies-73-12 a unit with the name arrives in the target between the check and the move: 409, nothing moved', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    // The move confirms what its preview showed; the race comes after.
    const caller = await asCaller(company, owner.userId)
    const { previewMark } = await previewMove(env, {
      ...caller,
      id: tree.almacenNorte.id,
      parentId: tree.sedeSur.id,
    })
    const racing = raceBefore(UPDATE, () =>
      insertUnit(company, { name: 'almacén norte', kind: 'Área', parent: tree.sedeSur }),
    )

    await expect(
      moveUnit(racing, {
        ...caller,
        by: byUser(owner.userId),
        limit: ampleLimit,
        id: tree.almacenNorte.id,
        parentId: tree.sedeSur.id,
        previewMark,
      }),
    ).rejects.toMatchObject({ code: 'companies.unit_name_taken' })
    const units = await shardUnits(company)
    expect(units.find((unit) => unit.id === tree.almacenNorte.id)?.parent_id).toBe(
      tree.sedeNorte.id,
    )
  })

  it('@id:companies-73-12 the unit is renamed to a name the target holds between the check and the move: 409', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    // The move confirms what its preview showed; the race comes after.
    const caller = await asCaller(company, owner.userId)
    const { previewMark } = await previewMove(env, {
      ...caller,
      id: tree.almacenNorte.id,
      parentId: tree.sedeSur.id,
    })
    const racing = raceBefore(UPDATE, async () =>
      (await unitTreeRepo(env, 'shard-1')).update({
        tenantId: company.id,
        unit: tree.almacenNorte,
        name: 'ALMACÉN SUR',
        at: '2026-12-21T00:00:00.000Z',
        by: byUser(owner.userId),
      }),
    )

    await expect(
      moveUnit(racing, {
        ...caller,
        by: byUser(owner.userId),
        limit: ampleLimit,
        id: tree.almacenNorte.id,
        parentId: tree.sedeSur.id,
        previewMark,
      }),
    ).rejects.toMatchObject({ code: 'companies.unit_name_taken' })
    const units = await shardUnits(company)
    expect(units.find((unit) => unit.id === tree.almacenNorte.id)?.parent_id).toBe(
      tree.sedeNorte.id,
    )
  })

  it('@id:companies-73-12 two units with one name moved into one parent at once: one applies, the other 409', async () => {
    for (let round = 0; round < ROUNDS; round++) {
      const { owner, company } = await ownCompany()
      const tree = await seedNorthwind(company)
      const norte = await insertUnit(company, {
        name: 'Taller',
        kind: 'Área',
        parent: tree.sedeNorte,
      })
      const sur = await insertUnit(company, { name: 'TALLER', kind: 'Área', parent: tree.sedeSur })

      const answers = await Promise.all([
        unitsApi(owner.token, company.slug).move(norte.id, tree.finanzas.id),
        unitsApi(owner.token, company.slug).move(sur.id, tree.finanzas.id),
      ])

      expect(answers.map((answer) => answer.status).sort()).toEqual([200, 409])
      const refused = answers.find((answer) => answer.status === 409)
      expect(await refused?.json()).toMatchObject({ code: 'companies.unit_name_taken' })
      const units = await shardUnits(company)
      expectConsistentTree(units)
      expect(units.filter((unit) => unit.parent_id === tree.finanzas.id)).toHaveLength(1)
    }
  })
})
