import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { unitPlacementRepo } from '../../_repo/units/unit-placement.d1.repo'
import { ampleLimit, asCaller, byUser, raceBefore, shardUnits } from '../units.shard.test-support'
import {
  addMember,
  type Company,
  insertUnit,
  ownCompany,
  seedNorthwind,
  type Unit,
  unitsApi,
} from '../units.test-support'
import { updateUnit } from './update-unit.logic'

// Ticket #73, E4, E6 and E18: the rename checks, in its own write, that no sibling holds the name and that the
// unit is still where it was read, so the caller's right to manage it still holds. A sibling that takes the
// name, or a move, between the read and the write never leaves twins nor a rename outside the caller's branch.

const UPDATE = /^update "core_units"/i
const ROUNDS = 5
const AT = '2026-12-21T00:00:00.000Z'

const stored = async (company: Company, id: string) =>
  (await shardUnits(company)).find((unit) => unit.id === id)

// Moves `unit` under `target` as the owner would, while the rename is between its read and its write.
const moveMeanwhile =
  (company: Company, { unit, target }: { unit: Unit; target: Unit }) =>
  async () =>
    expect(
      await (await unitPlacementRepo(env, 'shard-1')).move({
        tenantId: company.id,
        // Every unit of these trees is on: those above it are the ids along its path.
        unit: { ...unit, unitOn: unit.path.split('/').filter(Boolean) },
        target,
        consequences: [],
        at: AT,
        by: byUser(company.id),
      }),
    ).toBe(true)

async function rename(
  racing: typeof env,
  {
    company,
    userId,
    id,
    ...input
  }: { company: Company; userId: string; id: string; name: string; kind?: string },
) {
  return updateUnit(racing, {
    ...(await asCaller(company, userId)),
    by: byUser(userId),
    limit: ampleLimit,
    id,
    input,
  })
}

describe('renaming a unit while the tree changes', () => {
  it('@id:companies-73-4 a sibling takes the name between the check and the write: 409, and no twin', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const racing = raceBefore(UPDATE, () =>
      insertUnit(company, { name: 'OFICINA CENTRAL', kind: 'Área', parent: tree.sedeNorte }),
    )

    await expect(
      rename(racing, {
        company,
        userId: owner.userId,
        id: tree.almacenNorte.id,
        name: 'Oficina Central',
      }),
    ).rejects.toMatchObject({ code: 'companies.unit_name_taken' })
    expect((await stored(company, tree.almacenNorte.id))?.name).toBe('Almacén Norte')
  })

  it('@id:companies-73-18 the unit leaves the caller’s branch between the read and the write: 403, the name stays', async () => {
    const { company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const branchAdmin = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })
    const racing = raceBefore(
      UPDATE,
      moveMeanwhile(company, { unit: tree.almacenNorte, target: tree.sedeSur }),
    )

    await expect(
      rename(racing, {
        company,
        userId: branchAdmin.userId,
        id: tree.almacenNorte.id,
        name: 'Almacén Central',
      }),
    ).rejects.toMatchObject({ code: 'companies.forbidden' })
    expect(await stored(company, tree.almacenNorte.id)).toMatchObject({
      name: 'Almacén Norte',
      parent_id: tree.sedeSur.id,
    })
  })

  it('@id:companies-73-6 the unit moves inside the caller’s reach between the read and the write: renamed at its new place', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const racing = raceBefore(
      UPDATE,
      moveMeanwhile(company, { unit: tree.almacenNorte, target: tree.sedeSur }),
    )

    const row = await rename(racing, {
      company,
      userId: owner.userId,
      id: tree.almacenNorte.id,
      name: 'Almacén Central',
    })

    expect(row).toMatchObject({ name: 'Almacén Central', parentId: tree.sedeSur.id })
    expect(await stored(company, tree.almacenNorte.id)).toMatchObject({
      name: 'Almacén Central',
      parent_id: tree.sedeSur.id,
    })
  })

  it('@id:companies-73-8 the type changes between the read and the write of a name and the type it had: the last write leaves both', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const { id } = tree.finanzas
    const racing = raceBefore(UPDATE, async () => {
      const units = unitsApi(owner.token, company.slug)
      expect((await units.update(id, { kind: 'Área' })).status).toBe(200)
    })

    const row = await rename(racing, {
      company,
      userId: owner.userId,
      id,
      name: 'Contabilidad',
      kind: 'Equipo',
    })

    expect(row).toMatchObject({ name: 'Contabilidad', kind: 'team' })
  })

  it('@id:companies-73-4 the unit moves next to a sibling with the new name between the read and the write: 409', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const racing = raceBefore(
      UPDATE,
      moveMeanwhile(company, { unit: tree.almacenNorte, target: tree.sedeSur }),
    )

    await expect(
      rename(racing, {
        company,
        userId: owner.userId,
        id: tree.almacenNorte.id,
        name: 'almacén sur',
      }),
    ).rejects.toMatchObject({ code: 'companies.unit_name_taken' })
    expect((await stored(company, tree.almacenNorte.id))?.name).toBe('Almacén Norte')
  })

  it('@id:companies-73-4 two siblings renamed to one free name at once: one 200, one 409', async () => {
    for (let round = 0; round < ROUNDS; round++) {
      const { owner, company } = await ownCompany()
      const tree = await seedNorthwind(company)

      const answers = await Promise.all([
        unitsApi(owner.token, company.slug).update(tree.almacenNorte.id, {
          name: 'Almacén Central',
        }),
        unitsApi(owner.token, company.slug).update(tree.oficinaNorte.id, {
          name: 'ALMACÉN CENTRAL',
        }),
      ])

      expect(answers.map((answer) => answer.status).sort()).toEqual([200, 409])
      const refused = answers.find((answer) => answer.status === 409)
      expect(await refused?.json()).toMatchObject({ code: 'companies.unit_name_taken' })
      const names = (await shardUnits(company)).map((unit) => unit.name?.toLocaleLowerCase('es'))
      expect(names.filter((name) => name === 'almacén central')).toHaveLength(1)
    }
  })
})
