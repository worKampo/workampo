import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { shardUnits } from './units.shard.test-support'
import { insertUnit, ownCompany, rootOf, seedNorthwind, unitsApi } from './units.test-support'

// Ticket #73, E19: a member of Northwind asks for a unit of Contoso, through Northwind's address or Contoso's.
// Every query filters by the company of the address, so the unit does not exist for them: the same 404 as an
// unknown one, and nothing of Contoso changes.

async function twoCompanies() {
  const northwind = await ownCompany('Northwind Logistics')
  const tree = await seedNorthwind(northwind.company)
  const contoso = await ownCompany('Contoso')
  const contosoRoot = rootOf(contoso.company)
  const contosoNorte = await insertUnit(contoso.company, {
    name: 'Contoso Norte',
    kind: 'Sede',
    parent: contosoRoot,
  })
  const contosoSur = await insertUnit(contoso.company, {
    name: 'Contoso Sur',
    kind: 'Sede',
    parent: contosoRoot,
  })

  return { northwind, tree, contoso, contosoNorte, contosoSur }
}

describe('a unit of another company', () => {
  for (const address of ['northwind', 'contoso'] as const) {
    it.fails(`@id:companies-73-19 through ${address}'s address, seeing or changing a unit of Contoso is a 404`, async () => {
      const { northwind, tree, contoso, contosoNorte, contosoSur } = await twoCompanies()
      const token = northwind.owner.token
      const slug = (address === 'northwind' ? northwind : contoso).company.slug
      const contosoBefore = await shardUnits(contoso.company)
      const northwindBefore = await shardUnits(northwind.company)

      const answers = [
        await unitsApi(token, slug).access(contosoNorte.id),
        await unitsApi(token, slug).preview(contosoNorte.id, contosoSur.id),
        await unitsApi(token, slug).update(contosoNorte.id, { name: 'Robada' }),
        await unitsApi(token, slug).update(contosoNorte.id, { kind: 'Robada' }),
        await unitsApi(token, slug).move(contosoNorte.id, contosoSur.id),
        await unitsApi(token, slug).move(contosoNorte.id, tree.sedeSur.id),
        await unitsApi(token, slug).move(tree.almacenNorte.id, contosoNorte.id),
        await unitsApi(token, slug).create({
          parentId: contosoNorte.id,
          name: 'Intrusa',
          kind: 'Área',
        }),
      ]

      for (const answer of answers)
        await expectProblem(answer, { status: 404, code: 'companies.not_found' })
      expect(await shardUnits(contoso.company)).toEqual(contosoBefore)
      expect(await shardUnits(northwind.company)).toEqual(northwindBefore)
      // Contoso's owner reaches the same unit, so the 404s above are about who asks.
      expect(
        (await unitsApi(contoso.owner.token, contoso.company.slug).access(contosoNorte.id)).status,
      ).toBe(200)
    })
  }

  it.fails('@id:companies-73-19 the 404 of a unit of another company is the same as for a unit that does not exist', async () => {
    const { northwind, contosoNorte } = await twoCompanies()
    const { token } = northwind.owner
    const { slug } = northwind.company

    const foreign = await unitsApi(token, slug).access(contosoNorte.id)
    const missing = await unitsApi(token, slug).access(crypto.randomUUID())

    expect(foreign.status).toBe(404)
    expect(await foreign.text()).toBe(await missing.text())
    expect((await unitsApi(token, slug).access(northwind.company.id)).status).toBe(200)
  })
})
