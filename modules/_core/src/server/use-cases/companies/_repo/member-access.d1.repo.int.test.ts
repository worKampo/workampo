import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { addMember, ownCompany, rootOf, seedNorthwind } from '../units/units.test-support'
import { memberAccessRepo } from './member-access.d1.repo'

// Ticket #73: the reads of accesses the units feature needs, each joined to its unit and its member
// inside the one company (E1, E22).

const SHARD = 'shard-1'

async function northwind() {
  const { company } = await ownCompany()
  const tree = await seedNorthwind(company)
  const bea = await addMember(company, {
    name: 'Bea',
    roles: [
      { role: 'admin', unitId: tree.sedeNorte.id },
      { role: 'member', unitId: tree.almacenSur.id },
    ],
  })

  return { company, tree, bea }
}

describe('memberAccessRepo', () => {
  it('@id:companies-73-22 gives a member their accesses with each unit path and state', async () => {
    const { company, tree, bea } = await northwind()

    const rows = await (await memberAccessRepo(env, SHARD)).ofMember({
      tenantId: company.id,
      memberId: bea.memberId,
    })

    expect(rows).toEqual(
      expect.arrayContaining([
        {
          roleKey: 'admin',
          unitId: tree.sedeNorte.id,
          unitName: 'Sede Norte',
          unitPath: tree.sedeNorte.path,
          unitIsActive: true,
        },
        {
          roleKey: 'member',
          unitId: tree.almacenSur.id,
          unitName: 'Almacén Sur',
          unitPath: tree.almacenSur.path,
          unitIsActive: true,
        },
      ]),
    )
    expect(rows).toHaveLength(2)
  })

  it('@id:companies-73-22 gives who holds each access in a branch and on a set of units, never of another company', async () => {
    const { company, tree, bea } = await northwind()
    const other = await northwind()
    const repo = await memberAccessRepo(env, SHARD)

    const branch = await repo.inBranch({ tenantId: company.id, path: tree.sedeNorte.path })
    const ancestors = await repo.onUnits({
      tenantId: company.id,
      unitIds: [company.id, tree.sedeNorte.id, other.tree.sedeNorte.id],
    })
    const whole = await repo.inBranch({ tenantId: company.id, path: rootOf(company).path })

    expect(branch).toEqual([
      expect.objectContaining({
        memberId: bea.memberId,
        roleKey: 'admin',
        unitId: tree.sedeNorte.id,
        unitPath: tree.sedeNorte.path,
        status: 'active',
        name: 'Bea',
        email: expect.any(String),
        altKey: null,
        avatarKey: null,
      }),
    ])
    expect(ancestors.map(({ memberId, unitId }) => [memberId, unitId])).toEqual(
      expect.arrayContaining([
        [bea.memberId, tree.sedeNorte.id],
        [expect.any(String), company.id],
      ]),
    )
    expect(ancestors).toHaveLength(2)
    expect(whole.map(({ unitId }) => unitId).sort()).toEqual(
      [company.id, tree.sedeNorte.id, tree.almacenSur.id].sort(),
    )
    expect(whole.some(({ memberId }) => memberId === other.bea.memberId)).toBe(false)
  })

  it('gives every access of a set of members, never of another company, and none for no one', async () => {
    const { company, tree, bea } = await northwind()
    const other = await northwind()
    const repo = await memberAccessRepo(env, SHARD)

    const rows = await repo.ofMembers({
      tenantId: company.id,
      memberIds: [bea.memberId, other.bea.memberId],
    })

    expect(rows.map(({ memberId, unitId }) => [memberId, unitId]).sort()).toEqual(
      [tree.sedeNorte.id, tree.almacenSur.id].map((unitId) => [bea.memberId, unitId]).sort(),
    )
    expect(await repo.ofMembers({ tenantId: company.id, memberIds: [] })).toEqual([])
  })
})
