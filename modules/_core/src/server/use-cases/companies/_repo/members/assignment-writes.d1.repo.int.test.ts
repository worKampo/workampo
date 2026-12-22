import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { addMember, type Company, ownCompany, seedNorthwind } from '../../units/units.test-support'
import { assignmentWritesRepo } from './assignment-writes.d1.repo'

// Ticket #591, E11: the writes of accesses #593 and #594 will use, with no logic of who may write them. One
// access per person and unit: giving a role on a unit where the person already has one changes it (an upsert on
// company + person + unit), and writes nothing when the role is the same. Every write stays inside its company
// and says whether it wrote.

// The member's accesses in the shard, by unit, each with its id, role and when it was created.
async function accessRows(company: Company, memberId: string) {
  const { results } = await env.DB_SHARD_1.prepare(
    'SELECT id, unit_id, role_key, created_at FROM core_assignments WHERE tenant_id = ? AND member_id = ? ORDER BY unit_id, role_key',
  )
    .bind(company.id, memberId)
    .all<{ id: string; unit_id: string; role_key: string; created_at: string }>()

  return results
}

// The owner's access, the one the company was created with, on the root.
async function ownerAccess(company: Company) {
  const row = await env.DB_SHARD_1.prepare(
    "SELECT id, member_id, unit_id FROM core_assignments WHERE tenant_id = ? AND role_key = 'owner'",
  )
    .bind(company.id)
    .first<{ id: string; member_id: string; unit_id: string }>()
  if (!row) throw new Error(`no owner in ${company.slug}`)

  return { tenantId: company.id, id: row.id, memberId: row.member_id, unitId: row.unit_id }
}

// The member's one access on the unit.
async function accessOn(
  company: Company,
  { memberId, unitId }: { memberId: string; unitId: string },
) {
  const row = (await accessRows(company, memberId)).find((access) => access.unit_id === unitId)
  if (!row) throw new Error(`no access of ${memberId} on ${unitId}`)

  return row
}

const SHARD = 'shard-1'
const AT = '2026-12-20T00:00:00.000Z' // what `addMember` writes
const LATER = '2026-12-22T10:00:00.000Z'

async function northwind() {
  const { company } = await ownCompany('Northwind Logistics')
  const tree = await seedNorthwind(company)
  const ana = await addMember(company, {
    name: 'Ana',
    roles: [
      { role: 'member', unitId: tree.sedeNorte.id },
      { role: 'viewer', unitId: tree.sedeSur.id },
    ],
  })
  const repo = await assignmentWritesRepo(env, SHARD)

  return { company, tree, ana, repo }
}

describe('assignmentRepo.upsert', () => {
  it('gives an access where the person had none, created at the given instant', async () => {
    const { company, tree, ana, repo } = await northwind()

    const wrote = await repo.upsert({
      tenantId: company.id,
      memberId: ana.memberId,
      unitId: tree.finanzas.id,
      roleKey: 'viewer',
      at: LATER,
    })

    expect(wrote).toBe(true)
    expect(
      (await accessRows(company, ana.memberId)).find((row) => row.unit_id === tree.finanzas.id),
    ).toEqual(expect.objectContaining({ role_key: 'viewer', created_at: LATER }))
  })

  it('@id:companies-74-11 Ana, member in Sede Norte, given admin there keeps one access, now admin, and her other accesses one each', async () => {
    const { company, tree, ana, repo } = await northwind()
    const before = await accessRows(company, ana.memberId)
    const sedeNorte = before.find((row) => row.unit_id === tree.sedeNorte.id)

    const wrote = await repo.upsert({
      tenantId: company.id,
      memberId: ana.memberId,
      unitId: tree.sedeNorte.id,
      roleKey: 'admin',
      at: LATER,
    })

    const after = await accessRows(company, ana.memberId)
    expect(wrote).toBe(true)
    expect(after.filter((row) => row.unit_id === tree.sedeNorte.id)).toEqual([
      { id: sedeNorte?.id, unit_id: tree.sedeNorte.id, role_key: 'admin', created_at: LATER },
    ])
    expect(after.filter((row) => row.unit_id === tree.sedeSur.id)).toEqual(
      before.filter((row) => row.unit_id === tree.sedeSur.id),
    )
    expect(after).toHaveLength(2)
  })

  it('@id:companies-74-11 the same role again writes nothing and leaves the access as it was', async () => {
    const { company, tree, ana, repo } = await northwind()
    const before = await accessRows(company, ana.memberId)

    const wrote = await repo.upsert({
      tenantId: company.id,
      memberId: ana.memberId,
      unitId: tree.sedeNorte.id,
      roleKey: 'member',
      at: LATER,
    })

    expect(wrote).toBe(false)
    expect(await accessRows(company, ana.memberId)).toEqual(before)
  })

  it('@id:companies-74-11 the same unit for another person and the same person in another company stay apart', async () => {
    const { company, tree, ana, repo } = await northwind()
    const bea = await addMember(company, {
      name: 'Bea',
      roles: [{ role: 'viewer', unitId: tree.sedeNorte.id }],
    })
    const other = await northwind()
    const others = await accessRows(other.company, other.ana.memberId)

    await repo.upsert({
      tenantId: company.id,
      memberId: ana.memberId,
      unitId: tree.sedeNorte.id,
      roleKey: 'admin',
      at: LATER,
    })

    expect(await accessRows(company, bea.memberId)).toEqual([
      expect.objectContaining({ unit_id: tree.sedeNorte.id, role_key: 'viewer', created_at: AT }),
    ])
    expect(await accessRows(other.company, other.ana.memberId)).toEqual(others)
  })

  it('writes nothing with a unit or a member of another company in the same shard', async () => {
    const { company, tree, ana, repo } = await northwind()
    const other = await northwind()
    const before = await accessRows(company, ana.memberId)

    const foreignUnit = await repo.upsert({
      tenantId: company.id,
      memberId: ana.memberId,
      unitId: other.tree.finanzas.id,
      roleKey: 'admin',
      at: LATER,
    })
    const foreignMember = await repo.upsert({
      tenantId: company.id,
      memberId: other.ana.memberId,
      unitId: tree.finanzas.id,
      roleKey: 'admin',
      at: LATER,
    })

    expect([foreignUnit, foreignMember]).toEqual([false, false])
    expect(await accessRows(company, ana.memberId)).toEqual(before)
    expect(await accessRows(company, other.ana.memberId)).toEqual([])
  })

  it('never changes an owner’s access, though no rule stopped the write', async () => {
    const { company, repo } = await northwind()
    const owner = await ownerAccess(company)
    const before = await accessRows(company, owner.memberId)

    expect(
      await repo.upsert({
        tenantId: owner.tenantId,
        memberId: owner.memberId,
        unitId: owner.unitId,
        roleKey: 'viewer',
        at: LATER,
      }),
    ).toBe(false)
    expect(await accessRows(company, owner.memberId)).toEqual(before)
  })
})

describe('assignmentRepo.upsert, while the unit stays where the rules saw it', () => {
  it('gives the access while the unit is at that path, and nothing once it moved', async () => {
    const { company, tree, ana, repo } = await northwind()
    const input = {
      tenantId: company.id,
      memberId: ana.memberId,
      roleKey: 'admin' as const,
      at: LATER,
    }

    expect(
      await repo.upsert({ ...input, unitId: tree.almacenNorte.id, unitPath: tree.sedeSur.path }),
    ).toBe(false)
    expect(
      await repo.upsert({
        ...input,
        unitId: tree.almacenNorte.id,
        unitPath: tree.almacenNorte.path,
      }),
    ).toBe(true)
  })
})

describe('assignmentRepo.change', () => {
  it('changes the role of that access by its id, and the same role again writes nothing', async () => {
    const { company, tree, ana, repo } = await northwind()
    const held = await accessOn(company, { memberId: ana.memberId, unitId: tree.sedeNorte.id })
    const input = { tenantId: company.id, id: held.id, roleKey: 'admin' as const, at: LATER }

    expect(await repo.change(input)).toBe(true)
    expect(await repo.change(input)).toBe(false)
    expect(
      await accessOn(company, { memberId: ana.memberId, unitId: tree.sedeNorte.id }),
    ).toMatchObject({
      id: held.id,
      role_key: 'admin',
      created_at: LATER,
    })
  })

  it('never gives back an access removed since it was read', async () => {
    const { company, tree, ana, repo } = await northwind()
    const held = await accessOn(company, { memberId: ana.memberId, unitId: tree.sedeNorte.id })
    await repo.remove({ tenantId: company.id, id: held.id })

    expect(
      await repo.change({ tenantId: company.id, id: held.id, roleKey: 'admin', at: LATER }),
    ).toBe(false)
    expect((await accessRows(company, ana.memberId)).map((row) => row.unit_id)).toEqual([
      tree.sedeSur.id,
    ])
  })

  it('writes nothing once the unit moved, for another company, nor on an owner’s access', async () => {
    const { company, tree, ana, repo } = await northwind()
    const other = await northwind()
    const held = await accessOn(company, { memberId: ana.memberId, unitId: tree.sedeNorte.id })
    const owner = await ownerAccess(company)
    const before = await accessRows(company, ana.memberId)
    const change = { id: held.id, roleKey: 'admin' as const, at: LATER }

    expect(
      await repo.change({ ...change, tenantId: company.id, unitPath: tree.sedeSur.path }),
    ).toBe(false)
    expect(await repo.change({ ...change, tenantId: other.company.id })).toBe(false)
    expect(
      await repo.change({ tenantId: company.id, id: owner.id, roleKey: 'viewer', at: LATER }),
    ).toBe(false)
    expect(await accessRows(company, ana.memberId)).toEqual(before)
    expect(
      await repo.change({ ...change, tenantId: company.id, unitPath: tree.sedeNorte.path }),
    ).toBe(true)
  })
})

describe('assignmentRepo.remove', () => {
  it('removes only that access, by its id, and says whether it removed one', async () => {
    const { company, tree, ana, repo } = await northwind()
    const held = await accessOn(company, { memberId: ana.memberId, unitId: tree.sedeNorte.id })
    const input = { tenantId: company.id, id: held.id }

    expect(await repo.remove(input)).toBe(true)
    expect(await repo.remove(input)).toBe(false)
    expect((await accessRows(company, ana.memberId)).map((row) => row.unit_id)).toEqual([
      tree.sedeSur.id,
    ])
  })

  it('leaves an access given again since the one it was asked to remove', async () => {
    const { company, tree, ana, repo } = await northwind()
    const held = await accessOn(company, { memberId: ana.memberId, unitId: tree.sedeNorte.id })
    await repo.remove({ tenantId: company.id, id: held.id })
    await repo.upsert({
      tenantId: company.id,
      memberId: ana.memberId,
      unitId: tree.sedeNorte.id,
      roleKey: 'admin',
      at: LATER,
    })

    expect(await repo.remove({ tenantId: company.id, id: held.id })).toBe(false)
    expect(
      await accessOn(company, { memberId: ana.memberId, unitId: tree.sedeNorte.id }),
    ).toMatchObject({
      role_key: 'admin',
    })
  })

  it('removes nothing for another company, once the unit moved, nor an owner’s access', async () => {
    const { company, tree, ana, repo } = await northwind()
    const other = await northwind()
    const held = await accessOn(company, { memberId: ana.memberId, unitId: tree.sedeNorte.id })
    const owner = await ownerAccess(company)
    const before = await accessRows(company, ana.memberId)
    const owners = await accessRows(company, owner.memberId)

    expect(await repo.remove({ tenantId: other.company.id, id: held.id })).toBe(false)
    expect(
      await repo.remove({ tenantId: company.id, id: held.id, unitPath: tree.sedeSur.path }),
    ).toBe(false)
    expect(await repo.remove({ tenantId: company.id, id: owner.id })).toBe(false)
    expect(await accessRows(company, ana.memberId)).toEqual(before)
    expect(await accessRows(company, owner.memberId)).toEqual(owners)
  })
})

describe('assignmentRepo.upsert and change, only while the member is active', () => {
  // #594: an access given or changed to someone leaving would be created after the instant the cleanup keeps,
  // and outlive their removal. The write itself checks the member, so a removal between reading and writing
  // leaves nothing behind.
  async function withAnaAs(status: 'leaving' | 'suspended') {
    const northwindWithAna = await northwind()
    const { company, ana } = northwindWithAna
    await env.DB_SHARD_1.prepare(
      'UPDATE core_members SET status = ? WHERE tenant_id = ? AND id = ?',
    )
      .bind(status, company.id, ana.memberId)
      .run()

    return northwindWithAna
  }

  for (const status of ['leaving', 'suspended'] as const) {
    it.fails(`gives no access to a ${status} member, on a new unit nor on one where she has one`, async () => {
      const { company, tree, ana, repo } = await withAnaAs(status)
      const before = await accessRows(company, ana.memberId)
      const give = { tenantId: company.id, memberId: ana.memberId, at: LATER }

      const wrote = [
        await repo.upsert({ ...give, unitId: tree.finanzas.id, roleKey: 'viewer' }),
        await repo.upsert({ ...give, unitId: tree.sedeNorte.id, roleKey: 'admin' }),
      ]

      expect(wrote).toEqual([false, false])
      expect(await accessRows(company, ana.memberId)).toEqual(before)
    })

    it.fails(`changes no access of a ${status} member`, async () => {
      const { company, tree, ana, repo } = await withAnaAs(status)
      const held = await accessOn(company, { memberId: ana.memberId, unitId: tree.sedeNorte.id })
      const before = await accessRows(company, ana.memberId)

      expect(
        await repo.change({ tenantId: company.id, id: held.id, roleKey: 'admin', at: LATER }),
      ).toBe(false)
      expect(await accessRows(company, ana.memberId)).toEqual(before)
    })
  }

  it('an active member next to her is given and changed as before', async () => {
    const { company, tree, repo } = await withAnaAs('leaving')
    const bea = await addMember(company, {
      name: 'Bea',
      roles: [{ role: 'viewer', unitId: tree.sedeNorte.id }],
    })
    const held = await accessOn(company, { memberId: bea.memberId, unitId: tree.sedeNorte.id })

    expect(
      await repo.upsert({
        tenantId: company.id,
        memberId: bea.memberId,
        unitId: tree.finanzas.id,
        roleKey: 'viewer',
        at: LATER,
      }),
    ).toBe(true)
    expect(
      await repo.change({ tenantId: company.id, id: held.id, roleKey: 'admin', at: LATER }),
    ).toBe(true)
  })
})
