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
    "SELECT member_id, unit_id FROM core_assignments WHERE tenant_id = ? AND role_key = 'owner'",
  )
    .bind(company.id)
    .first<{ member_id: string; unit_id: string }>()
  if (!row) throw new Error(`no owner in ${company.slug}`)

  return { tenantId: company.id, memberId: row.member_id, unitId: row.unit_id }
}

const SHARD = 'shard-1'
const AT = '2026-12-20T00:00:00.000Z' // what `addMember` writes
const LATER = '2026-12-22T10:00:00.000Z'
const LATEST = '2026-12-23T10:00:00.000Z'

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

    expect(await repo.upsert({ ...owner, roleKey: 'viewer', at: LATER })).toBe(false)
    expect(await accessRows(company, owner.memberId)).toEqual(before)
  })
})

describe('assignmentRepo.remove', () => {
  it('removes only that access, and says whether it removed one', async () => {
    const { company, tree, ana, repo } = await northwind()
    const input = { tenantId: company.id, memberId: ana.memberId, unitId: tree.sedeNorte.id }

    expect(await repo.remove(input)).toBe(true)
    expect(await repo.remove(input)).toBe(false)
    expect((await accessRows(company, ana.memberId)).map((row) => row.unit_id)).toEqual([
      tree.sedeSur.id,
    ])
  })

  it('removes nothing when called for another company', async () => {
    const { company, tree, ana, repo } = await northwind()
    const other = await northwind()
    const before = await accessRows(company, ana.memberId)

    const removed = await repo.remove({
      tenantId: other.company.id,
      memberId: ana.memberId,
      unitId: tree.sedeNorte.id,
    })

    expect(removed).toBe(false)
    expect(await accessRows(company, ana.memberId)).toEqual(before)
  })

  it('never removes an owner’s access, though no rule stopped the write', async () => {
    const { company, repo } = await northwind()
    const owner = await ownerAccess(company)
    const before = await accessRows(company, owner.memberId)

    expect(await repo.remove(owner)).toBe(false)
    expect(await accessRows(company, owner.memberId)).toEqual(before)
  })
})

describe('assignmentRepo.removeOfMemberBefore', () => {
  it('removes the member’s accesses created before the instant, and keeps the later ones and everyone else’s', async () => {
    const { company, tree, ana, repo } = await northwind()
    const bea = await addMember(company, {
      name: 'Bea',
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })
    // Given after she started leaving: created at the instant itself and after it.
    await repo.upsert({
      tenantId: company.id,
      memberId: ana.memberId,
      unitId: tree.finanzas.id,
      roleKey: 'viewer',
      at: LATER,
    })
    await repo.upsert({
      tenantId: company.id,
      memberId: ana.memberId,
      unitId: tree.almacenSur.id,
      roleKey: 'member',
      at: LATEST,
    })

    const removed = await repo.removeOfMemberBefore({
      tenantId: company.id,
      memberId: ana.memberId,
      before: LATER,
    })

    expect(removed).toBe(true)
    expect((await accessRows(company, ana.memberId)).map((row) => row.unit_id).sort()).toEqual(
      [tree.finanzas.id, tree.almacenSur.id].sort(),
    )
    expect(await accessRows(company, bea.memberId)).toHaveLength(1)
  })

  it('removes nothing a second time, nor when called for another company', async () => {
    const { company, ana, repo } = await northwind()
    const other = await northwind()
    const before = await accessRows(company, ana.memberId)

    expect(
      await repo.removeOfMemberBefore({
        tenantId: other.company.id,
        memberId: ana.memberId,
        before: LATER,
      }),
    ).toBe(false)
    expect(await accessRows(company, ana.memberId)).toEqual(before)
    expect(
      await repo.removeOfMemberBefore({
        tenantId: company.id,
        memberId: ana.memberId,
        before: LATER,
      }),
    ).toBe(true)
    expect(
      await repo.removeOfMemberBefore({
        tenantId: company.id,
        memberId: ana.memberId,
        before: LATER,
      }),
    ).toBe(false)
    expect(await accessRows(company, ana.memberId)).toEqual([])
  })
})
