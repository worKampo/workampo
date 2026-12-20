import { describe, expect, it } from 'vitest'
import { expectConsistentTree, shardUnits } from '../units.shard.test-support'
import { ownCompany, seedNorthwind, unitsApi } from '../units.test-support'

// Ticket #73, E11: two people move, at the same time, Sede Norte into Sede Sur and Sede Sur into Sede Norte.
// Each move checks the paths it read inside its own batch, so the second finds them changed and writes nothing:
// one applies, the other is refused, and the tree keeps no cycle. Several rounds, so the two requests interleave
// in more than one order.

const ROUNDS = 5

describe('two crossed moves at once', () => {
  it.fails('@id:companies-73-11 only one applies, the other is refused, and the tree has no cycle', async () => {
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

  it.fails('@id:companies-73-11 the same move sent twice at once applies once and leaves the tree whole', async () => {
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
