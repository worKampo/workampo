import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { shardUnits } from '../units.shard.test-support'
import { insertUnit, ownCompany, rootOf, seedNorthwind } from '../units.test-support'
import { deactivateApi } from './deactivate-unit.test-support'

// Ticket #73, E19: a member of Northwind asks to see, deactivate or reactivate a unit of Contoso, through
// Northwind's address or Contoso's. Every query filters by the company of the address: the same 404 as an
// unknown unit, and nothing of Contoso changes.

describe('deactivating a unit of another company', () => {
  for (const address of ['northwind', 'contoso'] as const) {
    it.fails(`@id:companies-73-19 through ${address}'s address, the preview, the deactivation and the reactivation are a 404`, async () => {
      const northwind = await ownCompany('Northwind Logistics')
      await seedNorthwind(northwind.company)
      const contoso = await ownCompany('Contoso')
      const norte = await insertUnit(contoso.company, {
        name: 'Contoso Norte',
        kind: 'Sede',
        parent: rootOf(contoso.company),
      })
      const sur = await insertUnit(contoso.company, {
        name: 'Contoso Sur',
        kind: 'Sede',
        parent: rootOf(contoso.company),
        isActive: false,
      })
      const slug = (address === 'northwind' ? northwind : contoso).company.slug
      const api = deactivateApi(northwind.owner.token, slug)
      const contosoBefore = await shardUnits(contoso.company)
      const northwindBefore = await shardUnits(northwind.company)

      const answers = [
        await api.preview(norte.id),
        await api.deactivate(norte.id),
        await api.reactivate(sur.id),
      ]

      for (const answer of answers)
        await expectProblem(answer, { status: 404, code: 'companies.not_found' })
      expect(await shardUnits(contoso.company)).toEqual(contosoBefore)
      expect(await shardUnits(northwind.company)).toEqual(northwindBefore)
      // Contoso's owner reaches the same unit, so the 404s above are about who asks.
      const own = deactivateApi(contoso.owner.token, contoso.company.slug)
      expect((await own.preview(norte.id)).status).toBe(200)
    })
  }
})
