import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import {
  addMember,
  type Company,
  insertUnit,
  ownCompany,
  rootOf,
  seedNorthwind,
} from '../../units/units.test-support'
import { accessTargetRepo } from './access-target.d1.repo'
import { shardMemberWritesRepo } from './shard-member-writes.d1.repo'

type Situation = {
  company: Company
  ana: { memberId: string }
  tree: Awaited<ReturnType<typeof seedNorthwind>>
}

// Tickets #591 and #594: the writes on a member in the shard: «leaving», and the cleanup that ends a removal. The
// cleanup is one batch: the member to «leaving», their accesses created before the instant they started leaving
// deleted (a retry deletes nothing newer, E20), then the member, only while «leaving». Each write stays inside
// its company.

// The member's accesses in the shard, by unit, each with its role and when it was created.
async function accessRows(company: Company, memberId: string) {
  const { results } = await env.DB_SHARD_1.prepare(
    'SELECT unit_id, role_key, created_at FROM core_member_access WHERE tenant_id = ? AND member_id = ? ORDER BY unit_id, role_key',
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
    "INSERT INTO core_member_access (id, tenant_id, member_id, role_key, unit_id, created_at) VALUES (?, ?, ?, 'viewer', ?, ?)",
  )
    .bind(crypto.randomUUID(), company.id, memberId, unitId, createdAt)
    .run()
}

// The member's row in the shard, in any company.
async function shardMemberRow(memberId: string) {
  return env.DB_SHARD_1.prepare(
    'SELECT tenant_id, status, updated_at, updated_by FROM core_member WHERE id = ?',
  )
    .bind(memberId)
    .first<{ tenant_id: string; status: string; updated_at: string; updated_by: string }>()
}

const SHARD = 'shard-1'

// The member's accesses as the rules of a removal read them.
async function seenOf(company: Company, memberId: string) {
  const read = await (await accessTargetRepo(env, SHARD)).readMember({
    tenantId: company.id,
    memberId,
  })
  return read.accesses
}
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
      ...bea,
      at: LATER,
      by: { userId: owner.userId, requestId: 'request' },
      seen: [],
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
        ...bea,
        at: LATER,
        by: { userId: owner.userId, requestId: 'request' },
        seen: [],
      }),
    ).toBe(false)
    expect((await shardMemberRow(bea.memberId))?.status).toBe('active')
  })

  it('turns someone with many accesses to leaving: the rules’ rows go as one parameter, under D1’s 100 per query', async () => {
    const { owner, company } = await ownCompany('Northwind Logistics')
    const ana = await addMember(company, { name: 'Ana', roles: [] })
    for (let n = 0; n < 40; n++) {
      const unit = await insertUnit(company, {
        name: `Unidad ${n}`,
        kind: 'Área',
        parent: rootOf(company),
      })
      await insertAccess(company, { memberId: ana.memberId, unitId: unit.id, createdAt: LATER })
    }
    const repo = await shardMemberWritesRepo(env, SHARD)
    const seen = await seenOf(company, ana.memberId)

    expect(seen).toHaveLength(40)
    expect(
      await repo.setLeaving({
        tenantId: company.id,
        ...ana,
        at: LATEST,
        by: { userId: owner.userId, requestId: 'request' },
        seen,
      }),
    ).toBe(true)
    expect((await shardMemberRow(ana.memberId))?.status).toBe('leaving')
  })

  // Ana, member of Sede Norte, read by the rules of her removal; then, before the write, one change to her accesses.
  const meanwhile = {
    'an access given': async ({ company, ana, tree }: Situation) =>
      insertAccess(company, { memberId: ana.memberId, unitId: tree.finanzas.id, createdAt: LATER }),
    'her access changed': async ({ company, ana }: Situation) =>
      env.DB_SHARD_1.prepare(
        'UPDATE core_member_access SET created_at = ? WHERE tenant_id = ? AND member_id = ?',
      )
        .bind(LATER, company.id, ana.memberId)
        .run(),
    'her role changed at the same instant': async ({ company, ana }: Situation) =>
      env.DB_SHARD_1.prepare(
        "UPDATE core_member_access SET role_key = 'admin' WHERE tenant_id = ? AND member_id = ?",
      )
        .bind(company.id, ana.memberId)
        .run(),
    'her unit moved': async ({ company, tree }: Situation) =>
      env.DB_SHARD_1.prepare('UPDATE core_unit SET path = ? WHERE tenant_id = ? AND id = ?')
        .bind(`${tree.sedeSur.path}${tree.sedeNorte.id}/`, company.id, tree.sedeNorte.id)
        .run(),
  }

  for (const [what, change] of Object.entries(meanwhile))
    it(`writes nothing when her accesses are no longer the ones the rules read: ${what}`, async () => {
      const { owner, company } = await ownCompany('Northwind Logistics')
      const tree = await seedNorthwind(company)
      const ana = await addMember(company, {
        name: 'Ana',
        roles: [{ role: 'member', unitId: tree.sedeNorte.id }],
      })
      const repo = await shardMemberWritesRepo(env, SHARD)
      const seen = await seenOf(company, ana.memberId)
      const by = { userId: owner.userId, requestId: 'request' }
      const leaving = { tenantId: company.id, ...ana, at: LATEST, by }

      await change({ company, ana, tree })

      expect(await repo.setLeaving({ ...leaving, seen })).toBe(false)
      expect((await shardMemberRow(ana.memberId))?.status).toBe('active')
      expect(await repo.setLeaving({ ...leaving, seen: await seenOf(company, ana.memberId) })).toBe(
        true,
      )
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
    const repo = await shardMemberWritesRepo(env, SHARD)
    await repo.setLeaving({
      tenantId: company.id,
      ...ana,
      at: LATER,
      by: { userId: owner.userId, requestId: 'request' },
      seen: await seenOf(company, ana.memberId),
    })
    const cleanup = {
      tenantId: company.id,
      memberId: ana.memberId,
      before: LATER,
      by: owner.userId,
    }

    return { owner, company, tree, ana, bea, repo, cleanup }
  }

  it('@id:companies-74-18 deletes the accesses of someone leaving, then the member, and leaves everyone else', async () => {
    const { company, ana, bea, repo, cleanup } = await northwindWithAna()
    const beas = await accessRows(company, bea.memberId)

    expect(await repo.finishRemoval(cleanup)).toBe(true)

    expect(await accessRows(company, ana.memberId)).toEqual([])
    expect(await shardMemberRow(ana.memberId)).toBeNull()
    expect(await accessRows(company, bea.memberId)).toEqual(beas)
    expect((await shardMemberRow(bea.memberId))?.status).toBe('active')
  })

  it('@id:companies-74-20 keeps the accesses created at the instant she started leaving or after it', async () => {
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

  it('@id:companies-74-18 a cleanup that stopped half way is retried: it finishes and deletes nothing newer', async () => {
    const { company, tree, ana, repo, cleanup } = await northwindWithAna()
    // Half of the cleanup done: one of her accesses gone, the rest and the member still there.
    await env.DB_SHARD_1.prepare(
      'DELETE FROM core_member_access WHERE member_id = ? AND unit_id = ?',
    )
      .bind(ana.memberId, tree.sedeNorte.id)
      .run()

    await repo.finishRemoval(cleanup)
    await insertAccess(company, {
      memberId: ana.memberId,
      unitId: tree.finanzas.id,
      createdAt: LATEST,
    })
    expect(await repo.finishRemoval(cleanup)).toBe(true)

    expect(await accessRows(company, ana.memberId)).toEqual([
      { unit_id: tree.finanzas.id, role_key: 'viewer', created_at: LATEST },
    ])
    expect(await shardMemberRow(ana.memberId)).toBeNull()
  })

  it('touches nothing when called for another company', async () => {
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

  it('never deletes an owner’s access nor its member, even if the ownership passed after the rules read', async () => {
    const { company, ana, repo, cleanup } = await northwindWithAna()
    await env.DB_SHARD_1.prepare(
      "INSERT INTO core_member_access (id, tenant_id, member_id, role_key, unit_id, created_at) VALUES (?, ?, ?, 'owner', ?, ?)",
    )
      .bind(crypto.randomUUID(), company.id, ana.memberId, company.id, '2026-01-01T00:00:00.000Z')
      .run()

    expect(await repo.finishRemoval(cleanup)).toBe(false)

    expect((await accessRows(company, ana.memberId)).map((row) => row.role_key)).toEqual(['owner'])
    expect((await shardMemberRow(ana.memberId))?.status).toBe('leaving')
  })
})
