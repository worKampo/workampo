import { describe, expect, it } from 'vitest'
import { actionsOf, northwind, patchUnit, unitEntries } from './history.test-support'

// Ticket #75, E10: the id that groups the entries of one request. It is Cloudflare's CF-Ray when it looks like one;
// otherwise the server makes its own, so nothing a client sends is stored as it comes.

const RAY = '8f1a2b3c4d5e6f70-MAD'

async function renamedWith(headers: Record<string, string>) {
  const { company, tree, luis } = await northwind()
  const response = await patchUnit(
    { token: luis.token, company, id: tree.finanzas.id },
    { body: { name: 'Finanzas 2', kind: 'Departamento' }, headers },
  )
  expect(response.status).toBe(200)

  return unitEntries(company)
}

describe('the request id of the entries', () => {
  it.fails('@id:companies-75-7 the name and the kind changed at once leave two entries with the CF-Ray of the request', async () => {
    const entries = await renamedWith({ 'CF-Ray': RAY })

    expect(actionsOf(entries)).toEqual(['core.units.kind_changed', 'core.units.renamed'])
    expect(entries.map((entry) => entry.request_id)).toEqual([RAY, RAY])
  })

  for (const [what, ray] of [
    ['with the airport in lower case', '8f1a2b3c4d5e6f70-mad'],
    ['too short', '8f1a2b3c-MAD'],
    ['with something after it', `${RAY}-extra`],
    ['with SQL in it', `${RAY}'); DROP TABLE core_units;--`],
    ['with markup in it', '<script>alert(1)</script>'],
  ] as const)
    it.fails(`@id:companies-75-7 a CF-Ray ${what} is not stored: both entries share an id of the server`, async () => {
      const ids = (await renamedWith({ 'CF-Ray': ray })).map((entry) => entry.request_id)

      expect(ids).toHaveLength(2)
      expect(ids[0]).toBe(ids[1])
      expect(ids[0]).toMatch(/^[\w-]{8,}$/)
      expect(ids[0]).not.toBe(ray)
    })

  it.fails('@id:companies-75-7 two requests of one person have two ids', async () => {
    const { company, tree, units } = await northwind()

    for (const name of ['Finanzas 2', 'Finanzas 3'])
      expect((await units.update(tree.finanzas.id, { name })).status).toBe(200)

    const ids = (await unitEntries(company)).map((entry) => entry.request_id)
    expect(ids).toHaveLength(2)
    expect(new Set(ids).size).toBe(2)
  })
})
