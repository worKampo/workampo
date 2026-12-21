import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { shardUnits } from '../units.shard.test-support'
import {
  type AccessPerson,
  addMember,
  ownCompany,
  seedNorthwind,
  unitsApi,
} from '../units.test-support'

// Note 586: the move confirms what its preview showed. When someone changed the tree since, so that the preview
// would say something else, the move writes nothing and answers 409; the new preview's mark moves it.

type Preview = { loses: AccessPerson[]; gains: AccessPerson[]; previewMark: string }

async function northwindWithIvan() {
  const { owner, company } = await ownCompany()
  const tree = await seedNorthwind(company)
  await addMember(company, { roles: [{ role: 'member', unitId: tree.sedeNorte.id }], name: 'Iván' })

  return { api: unitsApi(owner.token, company.slug), company, tree }
}

describe('POST /api/t/:slug/units/:id/move on a stale preview', () => {
  it('@id:companies-586-1 another move changes who loses the access: the old mark is refused and nothing moves', async () => {
    const { api, company, tree } = await northwindWithIvan()
    const seen = await (await api.preview(tree.almacenNorte.id, tree.sedeSur.id)).json<Preview>()
    expect(seen.loses.map((person) => person.name)).toEqual(['Iván'])
    expect((await api.move(tree.sedeSur.id, tree.sedeNorte.id)).status).toBe(200)
    const before = await shardUnits(company)

    await expectProblem(
      await api.moveWith(tree.almacenNorte.id, {
        parentId: tree.sedeSur.id,
        previewMark: seen.previewMark,
      }),
      {
        status: 409,
        code: 'companies.unit_preview_stale',
      },
    )

    expect(await shardUnits(company)).toEqual(before)
    const fresh = await (await api.preview(tree.almacenNorte.id, tree.sedeSur.id)).json<Preview>()
    expect(fresh.loses).toEqual([])
    expect(fresh.previewMark).not.toBe(seen.previewMark)
    const moved = await api.moveWith(tree.almacenNorte.id, {
      parentId: tree.sedeSur.id,
      previewMark: fresh.previewMark,
    })
    expect(moved.status).toBe(200)
    expect(await moved.json()).toMatchObject({ parentId: tree.sedeSur.id })
  })

  it('@id:companies-586-1 a change the preview does not show leaves its mark good', async () => {
    const { api, tree } = await northwindWithIvan()
    const seen = await (await api.preview(tree.almacenNorte.id, tree.sedeSur.id)).json<Preview>()
    expect((await api.update(tree.finanzas.id, { name: 'Contabilidad' })).status).toBe(200)

    const moved = await api.moveWith(tree.almacenNorte.id, {
      parentId: tree.sedeSur.id,
      previewMark: seen.previewMark,
    })

    expect(moved.status).toBe(200)
  })

  it('@id:companies-586-1 a move without the mark of a preview is a 400', async () => {
    const { api, tree } = await northwindWithIvan()

    for (const body of [
      { parentId: tree.sedeSur.id },
      { parentId: tree.sedeSur.id, previewMark: '' },
    ])
      await expectProblem(await api.moveWith(tree.almacenNorte.id, body), {
        status: 400,
        code: 'companies.invalid_request',
      })
  })
})
