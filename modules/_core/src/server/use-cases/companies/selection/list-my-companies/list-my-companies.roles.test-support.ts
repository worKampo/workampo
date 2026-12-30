import { env } from 'cloudflare:workers'
import {
  AT,
  type Item,
  type MemberStatus,
  type Role,
  random,
} from './list-my-companies.test-support'

// Ticket #447: companies with my roles on their root unit in the shard, written directly.

// The root unit of a company in the shard: its id is the company's id.
async function addRootUnit(tenantId: string) {
  await env.DB_SHARD_1.prepare(
    "INSERT INTO core_unit (id, tenant_id, parent_id, name, kind, path, attributes, is_active, created_at, updated_at, updated_by) VALUES (?, ?, NULL, NULL, 'company', ?, '{}', 1, ?, ?, ?)",
  )
    .bind(tenantId, tenantId, `${tenantId}/`, AT, AT, tenantId)
    .run()
}

export async function addChildUnit(tenantId: string) {
  const id = crypto.randomUUID()
  await env.DB_SHARD_1.prepare(
    "INSERT INTO core_unit (id, tenant_id, parent_id, name, kind, path, attributes, is_active, created_at, updated_at, updated_by) VALUES (?, ?, ?, 'Almacén', 'department', ?, '{}', 1, ?, ?, ?)",
  )
    .bind(id, tenantId, tenantId, `${tenantId}/${id}/`, AT, AT, tenantId)
    .run()

  return id
}

export async function insertAccess(
  { tenantId, memberId }: { tenantId: string; memberId: string },
  { role, unitId = tenantId }: { role: Role; unitId?: string },
) {
  await env.DB_SHARD_1.prepare(
    'INSERT INTO core_member_access (id, tenant_id, member_id, role_key, unit_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(crypto.randomUUID(), tenantId, memberId, role, unitId, AT)
    .run()
}

// The index row in DB_GLOBAL and the member in the shard, with one id, as creation writes them.
async function addMembership(
  userId: string,
  { tenantId, memberStatus }: { tenantId: string; memberStatus: MemberStatus },
) {
  const memberId = crypto.randomUUID()
  await env.DB_GLOBAL.prepare(
    'INSERT INTO core_user_membership (id, tenant_id, user_id, status, main_role, created_at, updated_at, updated_by) VALUES (?, ?, ?, ?, NULL, ?, ?, ?)',
  )
    .bind(memberId, tenantId, userId, memberStatus, AT, AT, userId)
    .run()
  await env.DB_SHARD_1.prepare(
    "INSERT INTO core_member (id, tenant_id, user_id, status, name, email, avatar_key, alt_key, copied_at, created_at, updated_at, updated_by) VALUES (?, ?, ?, ?, 'Ana', ?, NULL, NULL, ?, ?, ?, ?)",
  )
    .bind(
      memberId,
      tenantId,
      userId,
      memberStatus,
      `ana-${random()}@example.com`,
      AT,
      AT,
      AT,
      userId,
    )
    .run()

  return memberId
}

// A company with this user's membership and, in its shard, the root unit and these roles of the member on
// it (none: a company whose shard part is not complete, #161).
export async function addCompanyWithRoles(
  userId: string,
  {
    roles,
    shardId = 'shard-1',
    ...company
  }: {
    name: string
    roles: Role[]
    shardId?: string
    memberStatus?: MemberStatus
  },
) {
  const id = crypto.randomUUID()
  const slug = `co-${random()}`
  await env.DB_GLOBAL.prepare(
    "INSERT INTO core_company (id, slug, name, shard_id, status, created_at, updated_at, updated_by) VALUES (?, ?, ?, ?, 'active', ?, ?, ?)",
  )
    .bind(id, slug, company.name, shardId, AT, AT, userId)
    .run()
  const memberId = await addMembership(userId, {
    tenantId: id,
    memberStatus: company.memberStatus ?? 'active',
  })
  await addRootUnit(id)
  for (const role of roles) await insertAccess({ tenantId: id, memberId }, { role })

  return { id, tenantId: id, slug, memberId }
}

// Another person's membership in a company that already exists, with these roles on its root.
export async function join(
  userId: string,
  {
    tenantId,
    roles,
    memberStatus = 'active',
  }: { tenantId: string; roles: Role[]; memberStatus?: MemberStatus },
) {
  const memberId = await addMembership(userId, { tenantId, memberStatus })
  for (const role of roles) await insertAccess({ tenantId, memberId }, { role })

  return memberId
}

export const roleOf = (items: Item[], slug: string) =>
  items.find((item) => item.slug === slug)?.role

// A second shard row on the only local database. `uq_core_shard__binding_name` allows one row per
// binding and the tests have no second D1, so the index goes while the test runs and comes back after,
// once the row is gone. Two shard ids are what the grouping by shard reads.
export async function secondShardOnTheSameDatabase() {
  const id = `shard-test-${crypto.randomUUID()}`
  await env.DB_GLOBAL.prepare('DROP INDEX IF EXISTS uq_core_shard__binding_name').run()
  await env.DB_GLOBAL.prepare(
    "INSERT INTO core_shard (id, engine, binding_name, created_at) VALUES (?, 'd1', 'DB_SHARD_1', ?)",
  )
    .bind(id, AT)
    .run()

  return {
    id,
    remove: async () => {
      await env.DB_GLOBAL.batch([
        env.DB_GLOBAL.prepare(
          'DELETE FROM core_user_membership WHERE tenant_id IN (SELECT id FROM core_company WHERE shard_id = ?)',
        ).bind(id),
        env.DB_GLOBAL.prepare('DELETE FROM core_company WHERE shard_id = ?').bind(id),
        env.DB_GLOBAL.prepare('DELETE FROM core_shard WHERE id = ?').bind(id),
        env.DB_GLOBAL.prepare(
          'CREATE UNIQUE INDEX IF NOT EXISTS uq_core_shard__binding_name ON core_shard (binding_name)',
        ),
      ])
    },
  }
}
