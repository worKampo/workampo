import { describe, expect, it } from 'vitest'
import { ampleLimit, asCaller, byUser, raceBefore, shardUnits } from '../units.shard.test-support'
import {
  type Company,
  insertUnit,
  ownCompany,
  seedNorthwind,
  unitsApi,
} from '../units.test-support'
import { createUnit } from './create-unit.logic'

// Ticket #73, E4 and E12: the name among siblings is checked by the insert itself, so a sibling that takes the
// name after the check and before the insert, or a request with another key creating it at the same time,
// gets a 409 and never leaves two siblings with one name.

const INSERT = /^insert into "core_units"/i
const ROUNDS = 5

const namedAs = async (company: Company, name: string) =>
  (await shardUnits(company)).filter(
    (unit) => unit.name?.toLocaleLowerCase('es') === name.toLocaleLowerCase('es'),
  )

describe('creating a unit while its name is taken', () => {
  it('@id:companies-73-4 a sibling takes the name between the check and the insert: 409, and no twin', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const racing = raceBefore(INSERT, () =>
      insertUnit(company, { name: 'ALMACÉN ESTE', kind: 'Área', parent: tree.sedeNorte }),
    )

    await expect(
      createUnit(racing, {
        ...(await asCaller(company, owner.userId)),
        by: byUser(owner.userId),
        limit: ampleLimit,
        idempotencyKey: crypto.randomUUID(),
        input: { parentId: tree.sedeNorte.id, name: 'Almacén Este', kind: 'Área' },
      }),
    ).rejects.toMatchObject({ code: 'companies.unit_name_taken' })
    expect(await namedAs(company, 'Almacén Este')).toHaveLength(1)
  })

  it('@id:companies-73-4 two requests with their own keys create one name at once: one 201, one 409', async () => {
    for (let round = 0; round < ROUNDS; round++) {
      const { owner, company } = await ownCompany()
      const tree = await seedNorthwind(company)
      const request = { parentId: tree.sedeNorte.id, name: 'Almacén Este', kind: 'Área' }

      const answers = await Promise.all([
        unitsApi(owner.token, company.slug).create(request),
        unitsApi(owner.token, company.slug).create({ ...request, name: 'ALMACÉN ESTE' }),
      ])

      expect(answers.map((answer) => answer.status).sort()).toEqual([201, 409])
      const refused = answers.find((answer) => answer.status === 409)
      expect(await refused?.json()).toMatchObject({ code: 'companies.unit_name_taken' })
      expect(await namedAs(company, 'Almacén Este')).toHaveLength(1)
    }
  })
})
