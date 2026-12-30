import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { addMember, type Company, ownCompany } from '../../units/units.test-support'
import { viewRepo } from '../view.d1.repo'
import { shardMemberWritesRepo } from './shard-member-writes.d1.repo'

// Ticket #356, E9: the cleanup that ends a removal (`finishRemoval`) also deletes the person's saved views and last
// used ones of that company, and only those; whoever stays because they hold the owner's access keeps them.

const LATER = '2026-12-22T10:00:00.000Z'
const EARLIER = '2026-12-20T00:00:00.000Z'
const TABLES = ['core.units', 'core.history']

type Member = { company: Company; memberId: string }

// A view and a last used one in each table, written straight into the shard.
async function insertViews({ company, memberId }: Member) {
  for (const table of TABLES) {
    const id = crypto.randomUUID()
    await env.DB_SHARD_1.prepare(
      "INSERT INTO core_view (id, tenant_id, member_id, table_key, name, name_key, state, idempotency_key, body_hash, created_at, updated_at) VALUES (?, ?, ?, ?, 'Mis almacenes', 'mis almacenes', ?, ?, 'hash', ?, ?)",
    )
      .bind(
        id,
        company.id,
        memberId,
        table,
        JSON.stringify({ q: '', sort: 'name', hidden: [], pageSize: 50, f: {} }),
        crypto.randomUUID(),
        EARLIER,
        EARLIER,
      )
      .run()
    await env.DB_SHARD_1.prepare(
      'INSERT INTO core_view_last (tenant_id, member_id, table_key, view_key, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
      .bind(company.id, memberId, table, id, EARLIER, EARLIER)
      .run()
  }
}

async function countOf(table: 'core_view' | 'core_view_last', { company, memberId }: Member) {
  const row = await env.DB_SHARD_1.prepare(
    `SELECT count(*) AS total FROM ${table} WHERE tenant_id = ? AND member_id = ?`,
  )
    .bind(company.id, memberId)
    .first<{ total: number }>()

  return row?.total
}

const viewsOf = async (member: Member) => ({
  saved: await countOf('core_view', member),
  last: await countOf('core_view_last', member),
})

const ALL = { saved: TABLES.length, last: TABLES.length }
const NONE = { saved: 0, last: 0 }

const statusOf = (memberId: string) =>
  env.DB_SHARD_1.prepare('SELECT status FROM core_member WHERE id = ?')
    .bind(memberId)
    .first<string>('status')

// Ana, leaving Northwind since LATER, and Bea, who stays, both with views.
async function northwindWithAna() {
  const { owner, company } = await ownCompany('Northwind Logistics')
  const ana = { company, ...(await addMember(company, { name: 'Ana', roles: [] })) }
  const bea = { company, ...(await addMember(company, { name: 'Bea', roles: [] })) }
  await insertViews(ana)
  await insertViews(bea)
  const repo = await shardMemberWritesRepo(env, 'shard-1')
  const who = { tenantId: company.id, memberId: ana.memberId }
  const by = { userId: owner.userId, requestId: 'request' }
  expect(await repo.setLeaving({ ...who, userId: ana.userId, at: LATER, by, seen: [] })).toBe(true)

  return { company, ana, bea, repo, cleanup: { ...who, by: owner.userId, before: LATER } }
}

describe('shardMemberRepo.finishRemoval, the views', () => {
  it('@id:companies-356-9 deletes the views and the last used ones of who leaves, and nobody else’s', async () => {
    const { ana, bea, repo, cleanup } = await northwindWithAna()
    const contoso = await ownCompany('Contoso')
    const there = await addMember(contoso.company, { name: 'Ana', roles: [] })
    const anaThere = { company: contoso.company, memberId: there.memberId }
    await insertViews(anaThere)

    expect(await repo.finishRemoval(cleanup)).toBe(true)

    expect(await viewsOf(ana)).toEqual(NONE)
    expect(await statusOf(ana.memberId)).toBeNull()
    expect(await viewsOf(bea)).toEqual(ALL)
    expect(await viewsOf(anaThere)).toEqual(ALL)
  })

  it('@id:companies-356-9 leaving does not delete them yet, and a cleanup run twice ends the same', async () => {
    const { ana, bea, repo, cleanup } = await northwindWithAna()
    expect(await viewsOf(ana)).toEqual(ALL)

    await repo.finishRemoval(cleanup)
    await repo.finishRemoval(cleanup)

    expect(await viewsOf(ana)).toEqual(NONE)
    expect(await viewsOf(bea)).toEqual(ALL)
  })

  it('@id:companies-356-9 who stays because they hold the owner’s access keeps them', async () => {
    const { company, ana, repo, cleanup } = await northwindWithAna()
    await env.DB_SHARD_1.prepare(
      "INSERT INTO core_member_access (id, tenant_id, member_id, role_key, unit_id, created_at) VALUES (?, ?, ?, 'owner', ?, ?)",
    )
      .bind(crypto.randomUUID(), company.id, ana.memberId, company.id, EARLIER)
      .run()

    expect(await repo.finishRemoval(cleanup)).toBe(false)

    expect(await statusOf(ana.memberId)).toBe('leaving')
    expect(await viewsOf(ana)).toEqual(ALL)
  })

  it('@id:companies-356-9 a view being saved or used while they leave is not kept once they are gone', async () => {
    const { company, ana, bea, repo, cleanup } = await northwindWithAna()
    const inFlight = await viewRepo(env, 'shard-1')
    const saved = {
      table: 'core.units' as const,
      name: 'Tarde',
      state: { q: '', sort: 'name', hidden: [], pageSize: 50 as const, f: {} },
      cap: 20,
      at: LATER,
    }
    const write = async ({ memberId }: Member) => {
      const owner = { tenantId: company.id, memberId }
      const request = { idempotencyKey: crypto.randomUUID(), bodyHash: 'hash' }

      return {
        saved: Boolean(await inFlight.create(owner, { ...saved, request })),
        used: await inFlight.use(owner, { table: 'core.units', view: 'off', at: LATER }),
      }
    }
    await repo.finishRemoval(cleanup)

    expect(await write(ana)).toEqual({ saved: false, used: false })
    expect(await viewsOf(ana)).toEqual(NONE)
    expect(await write(bea)).toEqual({ saved: true, used: true })
  })

  it('@id:companies-356-9 called for another company it deletes nothing', async () => {
    const { ana, repo, cleanup } = await northwindWithAna()
    const contoso = await ownCompany('Contoso')

    await repo.finishRemoval({ ...cleanup, tenantId: contoso.company.id })

    expect(await viewsOf(ana)).toEqual(ALL)
  })
})
