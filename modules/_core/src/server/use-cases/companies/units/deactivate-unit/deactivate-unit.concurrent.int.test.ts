import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { markOf } from '../units.preview-mark.test-support'
import { ownCompany, seedNorthwind } from '../units.test-support'
import {
  activeUnits,
  deactivateApi,
  expectNoActiveUnderInactive,
} from './deactivate-unit.test-support'

// Ticket #73: a unit that is on has every unit above it on, whatever order the requests arrive in. The
// deactivation writes the whole branch in one statement and the reactivation checks the unit above in its own
// write, so a reactivation that arrives while the unit above goes off finds it off and writes nothing. Several
// rounds, so the requests interleave in more than one order.

const ROUNDS = 5

const switchOff = (id: string) =>
  env.DB_SHARD_1.prepare('UPDATE core_units SET is_active = 0 WHERE id = ?').bind(id).run()

describe('deactivating and reactivating at once', () => {
  it('@id:companies-73-15 reactivating Almacén Norte while Sede Norte is deactivated never leaves it on under a unit that is off', async () => {
    for (let round = 0; round < ROUNDS; round++) {
      const { owner, company } = await ownCompany()
      const tree = await seedNorthwind(company)
      await switchOff(tree.almacenNorte.id)
      const api = deactivateApi(owner.token, company.slug)
      const mark = await markOf(api.preview(tree.sedeNorte.id))

      const answers = await Promise.all([
        api.deactivate(tree.sedeNorte.id, mark),
        api.reactivate(tree.almacenNorte.id),
      ])

      // Exactly one applies. The deactivation first: the reactivation finds Sede Norte off (409). The reactivation
      // first, before or after the deactivation's check: the deactivation turns off nothing its preview did not
      // count, so it is refused as stale (409, note #586).
      expect(answers.map((answer) => answer.status).sort()).toEqual([200, 409])
      const [deactivation, reactivation] = answers
      if (deactivation.status === 200) {
        expect(await reactivation.json()).toMatchObject({ code: 'companies.unit_inactive_parent' })
        expect((await activeUnits(company)).get(tree.sedeNorte.id)).toBe(false)
      } else {
        expect(await deactivation.json()).toMatchObject({ code: 'companies.unit_preview_stale' })
      }
      await expectNoActiveUnderInactive(company)
    }
  })

  it('@id:companies-73-15 two reactivations at once, the one above and the one below, leave the tree consistent', async () => {
    for (let round = 0; round < ROUNDS; round++) {
      const { owner, company } = await ownCompany()
      const tree = await seedNorthwind(company)
      await switchOff(tree.sedeNorte.id)
      await switchOff(tree.almacenNorte.id)
      const api = deactivateApi(owner.token, company.slug)

      const answers = await Promise.all([
        api.reactivate(tree.sedeNorte.id),
        api.reactivate(tree.almacenNorte.id),
      ])

      expect(answers[0].status).toBe(200)
      expect([200, 409]).toContain(answers[1].status)
      expect((await activeUnits(company)).get(tree.sedeNorte.id)).toBe(true)
      await expectNoActiveUnderInactive(company)
    }
  })

  it('@id:companies-73-13 the same deactivation sent twice at once leaves the branch off and the rest on', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const api = deactivateApi(owner.token, company.slug)

    const answers = await Promise.all([
      api.deactivate(tree.sedeNorte.id),
      api.deactivate(tree.sedeNorte.id),
    ])

    expect(answers.map((answer) => answer.status)).toEqual([200, 200])
    const active = await activeUnits(company)
    for (const off of [tree.sedeNorte, tree.almacenNorte, tree.oficinaNorte])
      expect(active.get(off.id)).toBe(false)
    expect(active.get(tree.sedeSur.id)).toBe(true)
  })
})
