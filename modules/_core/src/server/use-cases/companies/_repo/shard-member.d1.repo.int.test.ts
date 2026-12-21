import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { addMember, ownCompany } from '../units/units.test-support'

// Ticket #591: the writes on a member in the shard #594 will use: «leaving» and the removal. Each stays inside
// its company and says whether it wrote.
//
// The writes do not exist yet: the repo is loaded at run time, so the tests compile and only their `it.fails`
// tests fail until they do. The implementer turns the loader into a plain import, and keeps the shape below as
// the one place to adapt if the final signatures differ.

type ShardMemberWrites = {
  setLeaving: (input: {
    tenantId: string
    memberId: string
    at: string
    by: string
  }) => Promise<boolean>
  remove: (input: { tenantId: string; memberId: string }) => Promise<boolean>
}

async function loadShardMemberWrites() {
  const path = './shard-member.d1.repo'
  const module: {
    shardMemberRepo: (dbs: typeof env, shardId: string) => Promise<ShardMemberWrites>
  } = await import(/* @vite-ignore */ path)
  return module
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

async function companyWithBea() {
  const { owner, company } = await ownCompany('Northwind Logistics')
  const bea = await addMember(company, { name: 'Bea', roles: [] })
  const repo = await (await loadShardMemberWrites()).shardMemberRepo(env, SHARD)

  return { owner, company, bea, repo }
}

describe('shardMemberRepo.setLeaving', () => {
  it.fails('turns the member to leaving, with when and who', async () => {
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

  it.fails('writes nothing when called for another company', async () => {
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

describe('shardMemberRepo.remove', () => {
  it.fails('removes the member of that company only, and says whether it removed one', async () => {
    const { company, bea, repo } = await companyWithBea()
    const other = await ownCompany('Contoso')

    expect(await repo.remove({ tenantId: other.company.id, memberId: bea.memberId })).toBe(false)
    expect(await shardMemberRow(bea.memberId)).not.toBeNull()
    expect(await repo.remove({ tenantId: company.id, memberId: bea.memberId })).toBe(true)
    expect(await shardMemberRow(bea.memberId)).toBeNull()
    expect(await repo.remove({ tenantId: company.id, memberId: bea.memberId })).toBe(false)
  })
})
