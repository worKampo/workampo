import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { addMember, type Company, ownCompany, seedNorthwind } from '../../units/units.test-support'
import { shardMemberWritesRepo } from './shard-member-writes.d1.repo'

// Tickets #591 and #594: the writes on a member in the shard: «leaving», and the cleanup that ends a removal. The
// cleanup is one batch: the member to «leaving», their accesses created before the instant they started leaving
// deleted (a retry deletes nothing newer, E20), then the member, only while «leaving». Each write stays inside
// its company.

type ShardMemberWrites = Awaited<ReturnType<typeof shardMemberWritesRepo>> & {
  finishRemoval(input: {
    tenantId: string
    memberId: string
    before: string
    by: string
  }): Promise<unknown>
}

// finishRemoval does not exist yet (#594): the repo is loaded at run time with the method it will have, so these
// tests compile and only their `it.fails` tests fail until it does. Its implementer turns this into the plain
// import above.
const REPO = './shard-member-writes.d1.repo'
async function loadRepo(): Promise<ShardMemberWrites> {
  const module: {
    shardMemberWritesRepo: (dbs: typeof env, shardId: string) => Promise<ShardMemberWrites>
  } = await import(/* @vite-ignore */ REPO)
  return module.shardMemberWritesRepo(env, SHARD)
}

// The member's accesses in the shard, by unit, each with its role and when it was created.
async function accessRows(company: Company, memberId: string) {
  const { results } = await env.DB_SHARD_1.prepare(
    'SELECT unit_id, role_key, created_at FROM core_assignments WHERE tenant_id = ? AND member_id = ? ORDER BY unit_id, role_key',
  )
    .bind(company.id, memberId)
    .all<{ unit_id: string; role_key: string; created_at: string }>()

  return results
}

// An access written straight into the shard, created at `createdAt`.
async function insertAccess(
  company: Company,
  { memberId, unitId, createdAt }: { memberId: string; unitId: string; createdAt: string },
) {
  await env.DB_SHARD_1.prepare(
    "INSERT INTO core_assignments (id, tenant_id, member_id, role_key, unit_id, created_at) VALUES (?, ?, ?, 'viewer', ?, ?)",
  )
    .bind(crypto.randomUUID(), company.id, memberId, unitId, createdAt)
    .run()
}

// The member's row in the shard, in any company.
async function shardMemberRow(memberId: string) {
  return env.DB_SHARD_1.prepare(
    'SELECT tenant_id, status, updated_at, updated_by FROM core_members WHERE id = ?',
  )
    .bind(memberId)
    .first<{ tenant_id: string; status: string; updated_at: string; updated_by: string }>()
}

const SHARD = 'shard-1'
const LATER = '2026-12-22T10:00:00.000Z'
const LATEST = '2026-12-23T10:00:00.000Z'

async function companyWithBea() {
  const { owner, company } = await ownCompany('Northwind Logistics')
  const bea = await addMember(company, { name: 'Bea', roles: [] })
  const repo = await shardMemberWritesRepo(env, SHARD)

  return { owner, company, bea, repo }
}

describe('shardMemberRepo.setLeaving', () => {
  it('turns the member to leaving, with when and who', async () => {
    const { owner, company, bea, repo } = await companyWithBea()

    const wrote = await repo.setLeaving({
      tenantId: company.id,
      memberId: bea.memberId,
      at: LATER,
      by: owner.userId,
    })

    expect(wrote).toBe(true)
    expect(await shardMemberRow(bea.memberId)).toEqual({
      tenant_id: company.id,
      status: 'leaving',
      updated_at: LATER,
      updated_by: owner.userId,
    })
  })

  it('writes nothing when called for another company', async () => {
    const { owner, bea, repo } = await companyWithBea()
    const other = await ownCompany('Contoso')

    expect(
      await repo.setLeaving({
        tenantId: other.company.id,
        memberId: bea.memberId,
        at: LATER,
        by: owner.userId,
      }),
    ).toBe(false)
    expect((await shardMemberRow(bea.memberId))?.status).toBe('active')
  })
})

describe('shardMemberRepo.finishRemoval', () => {
  // Ana, removed at LATER, with accesses from before (what `addMember` writes) in Sede Norte and Sede Sur; Bea, an
  // admin of Sede Norte who stays.
  async function northwindWithAna() {
    const { owner, company } = await ownCompany('Northwind Logistics')
    const tree = await seedNorthwind(company)
    const ana = await addMember(company, {
      name: 'Ana',
      roles: [
        { role: 'member', unitId: tree.sedeNorte.id },
        { role: 'viewer', unitId: tree.sedeSur.id },
      ],
    })
    const bea = await addMember(company, {
      name: 'Bea',
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })
    const repo = await loadRepo()
    await repo.setLeaving({
      tenantId: company.id,
      memberId: ana.memberId,
      at: LATER,
      by: owner.userId,
    })
    const cleanup = {
      tenantId: company.id,
      memberId: ana.memberId,
      before: LATER,
      by: owner.userId,
    }

    return { owner, company, tree, ana, bea, repo, cleanup }
  }

  it.fails('@id:companies-74-18 deletes the accesses of someone leaving, then the member, and leaves everyone else', async () => {
    const { company, ana, bea, repo, cleanup } = await northwindWithAna()
    const beas = await accessRows(company, bea.memberId)

    await repo.finishRemoval(cleanup)

    expect(await accessRows(company, ana.memberId)).toEqual([])
    expect(await shardMemberRow(ana.memberId)).toBeNull()
    expect(await accessRows(company, bea.memberId)).toEqual(beas)
    expect((await shardMemberRow(bea.memberId))?.status).toBe('active')
  })

  it.fails('@id:companies-74-20 keeps the accesses created at the instant she started leaving or after it', async () => {
    const { company, tree, ana, repo, cleanup } = await northwindWithAna()
    await insertAccess(company, {
      memberId: ana.memberId,
      unitId: tree.finanzas.id,
      createdAt: LATER,
    })
    await insertAccess(company, {
      memberId: ana.memberId,
      unitId: tree.almacenSur.id,
      createdAt: LATEST,
    })

    await repo.finishRemoval(cleanup)

    expect((await accessRows(company, ana.memberId)).map((row) => row.unit_id).sort()).toEqual(
      [tree.finanzas.id, tree.almacenSur.id].sort(),
    )
    expect(await shardMemberRow(ana.memberId)).toBeNull()
  })

  it.fails('@id:companies-74-18 a cleanup that stopped half way is retried: it finishes and deletes nothing newer', async () => {
    const { company, tree, ana, repo, cleanup } = await northwindWithAna()
    // Half of the cleanup done: one of her accesses gone, the rest and the member still there.
    await env.DB_SHARD_1.prepare('DELETE FROM core_assignments WHERE member_id = ? AND unit_id = ?')
      .bind(ana.memberId, tree.sedeNorte.id)
      .run()

    await repo.finishRemoval(cleanup)
    await insertAccess(company, {
      memberId: ana.memberId,
      unitId: tree.finanzas.id,
      createdAt: LATEST,
    })
    await repo.finishRemoval(cleanup)

    expect(await accessRows(company, ana.memberId)).toEqual([
      { unit_id: tree.finanzas.id, role_key: 'viewer', created_at: LATEST },
    ])
    expect(await shardMemberRow(ana.memberId)).toBeNull()
  })

  it.fails('touches nothing when called for another company', async () => {
    const { owner, company, ana, repo, cleanup } = await northwindWithAna()
    const other = await ownCompany('Contoso')
    const anas = await accessRows(company, ana.memberId)

    await repo.finishRemoval({ ...cleanup, tenantId: other.company.id, by: owner.userId })

    expect(await accessRows(company, ana.memberId)).toEqual(anas)
    expect(await shardMemberRow(ana.memberId)).toEqual({
      tenant_id: company.id,
      status: 'leaving',
      updated_at: LATER,
      updated_by: owner.userId,
    })
  })
})
