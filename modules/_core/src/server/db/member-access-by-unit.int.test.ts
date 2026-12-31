import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'

// Ticket #74, E11: one access per person and unit, whatever its role, and only with a role that exists.

const AT = '2026-12-21T00:00:00.000Z'

type Row = { tenant_id: string; member_id: string; role_key: string; unit_id: string }

// An access as «person role unit».
function row(access: string, tenant: string): Row {
  const [member = '', role = '', unit = ''] = access.split(' ')

  return { tenant_id: tenant, member_id: member, role_key: role, unit_id: unit }
}

async function insertAccess(r: Row) {
  return env.DB_SHARD_1.prepare(
    'INSERT INTO core_member_access (id, tenant_id, member_id, role_key, unit_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(crypto.randomUUID(), r.tenant_id, r.member_id, r.role_key, r.unit_id, AT)
    .run()
}

// A company root and `count` units inside it, for accesses to name.
async function unitsIn(tenant: string, count: number) {
  const insert = ({ id, parentId, path }: { id: string; parentId: string | null; path: string }) =>
    env.DB_SHARD_1.prepare(
      "INSERT INTO core_unit (id, tenant_id, parent_id, name, name_key, kind, path, attributes, is_active, created_at, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, 'Sede', ?, '{}', 1, ?, ?, ?)",
    )
      .bind(id, tenant, parentId, id, id, path, AT, AT, tenant)
      .run()
  const root = crypto.randomUUID()
  await insert({ id: root, parentId: null, path: `${root}/` })
  const ids: string[] = []
  for (let index = 0; index < count; index++) {
    const id = crypto.randomUUID()
    await insert({ id, parentId: root, path: `${root}/${id}/` })
    ids.push(id)
  }

  return ids
}

describe('one access per person and unit', () => {
  it('@id:companies-74-11 after the migrations a second access of one person on one unit is refused, whatever its role', async () => {
    const tenant = `northwind-${crypto.randomUUID()}`
    const [unit = ''] = await unitsIn(tenant, 1)
    await insertAccess(row(`ana member ${unit}`, tenant))

    await expect(insertAccess(row(`ana admin ${unit}`, tenant))).rejects.toThrow()
    const { results } = await env.DB_SHARD_1.prepare(
      'SELECT role_key FROM core_member_access WHERE tenant_id = ? AND member_id = ? AND unit_id = ?',
    )
      .bind(tenant, 'ana', unit)
      .all<{ role_key: string }>()
    expect(results).toEqual([{ role_key: 'member' }])
  })

  it('@id:companies-74-11 one access in each of several units, and the same unit for another person, still fit', async () => {
    const tenant = `northwind-${crypto.randomUUID()}`
    const [sedeNorte = '', sedeSur = ''] = await unitsIn(tenant, 2)

    await insertAccess(row(`ana member ${sedeNorte}`, tenant))
    await insertAccess(row(`ana admin ${sedeSur}`, tenant))
    await insertAccess(row(`bea admin ${sedeNorte}`, tenant))
  })

  it('@id:companies-74-11 the unique index is on company, person and unit', async () => {
    const index = await env.DB_SHARD_1.prepare(
      "SELECT sql FROM sqlite_master WHERE type = 'index' AND name = 'uq_core_member_access__tenant_id_member_id_unit_id'",
    ).first<{ sql: string }>()

    expect(index?.sql).toMatch(/\(\s*`?tenant_id`?\s*,\s*`?member_id`?\s*,\s*`?unit_id`?\s*\)/)
  })

  it('an access with a role that does not exist is refused by the rule of its table', async () => {
    const tenant = `northwind-${crypto.randomUUID()}`
    const [unit = ''] = await unitsIn(tenant, 1)

    await expect(insertAccess(row(`ana jefe ${unit}`, tenant))).rejects.toThrow(
      /core_member_access_role_key/,
    )
  })
})
