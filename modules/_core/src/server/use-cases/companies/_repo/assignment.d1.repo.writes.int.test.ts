import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { addMember, type Company, ownCompany, seedNorthwind } from '../units/units.test-support'

// Ticket #591, E11: the writes of accesses #593 and #594 will use, with no logic of who may write them. One
// access per person and unit: giving a role on a unit where the person already has one changes it (an upsert on
// company + person + unit), and writes nothing when the role is the same. Every write stays inside its company
// and says whether it wrote.
//
// The writes do not exist yet: the repo is loaded at run time, so the tests compile and only their `it.fails`
// tests fail until they do. The implementer turns the loader into a plain import, and keeps the shape below as
// the one place to adapt if the final signatures differ.

type AssignmentWrites = {
  upsert: (input: {
    tenantId: string
    memberId: string
    unitId: string
    roleKey: string
    at: string
  }) => Promise<boolean>
  remove: (input: { tenantId: string; memberId: string; unitId: string }) => Promise<boolean>
  removeOfMemberBefore: (input: {
    tenantId: string
    memberId: string
    before: string
  }) => Promise<boolean>
}

async function loadAssignmentWrites() {
  const path = './assignment.d1.repo'
  const module: {
    assignmentRepo: (dbs: typeof env, shardId: string) => Promise<AssignmentWrites>
  } = await import(/* @vite-ignore */ path)
  return module
}

// The member's accesses in the shard, by unit, each with its id, role and when it was created.
async function accessRows(company: Company, memberId: string) {
  const { results } = await env.DB_SHARD_1.prepare(
    'SELECT id, unit_id, role_key, created_at FROM core_assignments WHERE tenant_id = ? AND member_id = ? ORDER BY unit_id, role_key',
  )
    .bind(company.id, memberId)
    .all<{ id: string; unit_id: string; role_key: string; created_at: string }>()

  return results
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
  const repo = await (await loadAssignmentWrites()).assignmentRepo(env, SHARD)

  return { company, tree, ana, repo }
}

describe('assignmentRepo.upsert', () => {
  it.fails('gives an access where the person had none, created at the given instant', async () => {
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

  it.fails('@id:companies-74-11 Ana, member in Sede Norte, given admin there keeps one access, now admin, and her other accesses one each', async () => {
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

  it.fails('@id:companies-74-11 the same role again writes nothing and leaves the access as it was', async () => {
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

  it.fails('@id:companies-74-11 the same unit for another person and the same person in another company stay apart', async () => {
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
})

describe('assignmentRepo.remove', () => {
  it.fails('removes only that access, and says whether it removed one', async () => {
    const { company, tree, ana, repo } = await northwind()
    const input = { tenantId: company.id, memberId: ana.memberId, unitId: tree.sedeNorte.id }

    expect(await repo.remove(input)).toBe(true)
    expect(await repo.remove(input)).toBe(false)
    expect((await accessRows(company, ana.memberId)).map((row) => row.unit_id)).toEqual([
      tree.sedeSur.id,
    ])
  })

  it.fails('removes nothing when called for another company', async () => {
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
})

describe('assignmentRepo.removeOfMemberBefore', () => {
  it.fails('removes the member’s accesses created before the instant, and keeps the later ones and everyone else’s', async () => {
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

  it.fails('removes nothing a second time, nor when called for another company', async () => {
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
