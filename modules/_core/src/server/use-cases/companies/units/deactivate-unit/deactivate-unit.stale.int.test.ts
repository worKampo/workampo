import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { ownCompany, seedNorthwind, unitsApi } from '../units.test-support'
import { activeUnits, deactivateApi } from './deactivate-unit.test-support'

// Note 586: the deactivation confirms what its preview showed. When a unit came into the branch since, so that
// more would turn off than the dialog said, nothing turns off and it answers 409; the new preview's mark does it.

type Counts = { units: number; people: number; previewMark: string }

async function northwind() {
  const { owner, company } = await ownCompany()
  const tree = await seedNorthwind(company)

  return {
    api: deactivateApi(owner.token, company.slug),
    units: unitsApi(owner.token, company.slug),
    company,
    tree,
  }
}

describe('POST /api/t/:slug/units/:id/deactivate on a stale preview', () => {
  it('@id:companies-586-2 a unit moved into the branch since the preview: the old mark is refused and nothing turns off', async () => {
    const { api, units, company, tree } = await northwind()
    const seen = await (await api.preview(tree.sedeNorte.id)).json<Counts>()
    expect(seen.units).toBe(3)
    expect((await units.move(tree.finanzas.id, tree.sedeNorte.id)).status).toBe(200)
    const before = await activeUnits(company)

    await expectProblem(await api.deactivate(tree.sedeNorte.id, seen.previewMark), {
      status: 409,
      code: 'companies.unit_preview_stale',
    })

    expect(await activeUnits(company)).toEqual(before)
    const fresh = await (await api.preview(tree.sedeNorte.id)).json<Counts>()
    expect(fresh.units).toBe(4)
    expect((await api.deactivate(tree.sedeNorte.id, fresh.previewMark)).status).toBe(200)
    const after = await activeUnits(company)
    for (const off of [tree.sedeNorte, tree.almacenNorte, tree.oficinaNorte, tree.finanzas])
      expect(after.get(off.id)).toBe(false)
  })

  it('@id:companies-586-2 a branch already off answers the same, whatever the mark', async () => {
    const { api, tree } = await northwind()
    expect((await api.deactivate(tree.sedeNorte.id)).status).toBe(200)

    expect((await api.deactivate(tree.sedeNorte.id, 'an old mark')).status).toBe(200)
  })

  it('@id:companies-586-2 a deactivation without the mark of a preview is a 400', async () => {
    const { api, tree } = await northwind()

    await expectProblem(await api.deactivate(tree.almacenNorte.id, ''), {
      status: 400,
      code: 'companies.invalid_request',
    })
  })
})
