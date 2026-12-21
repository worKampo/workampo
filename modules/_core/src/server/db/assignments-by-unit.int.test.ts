import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { migrationQueries, replay } from './migrations.test-support'

// Ticket #74, E11 and E12: one access per person and unit. The shard's migrations first keep, of the roles a
// person holds on one unit, only the strongest (owner > admin > member > viewer) and delete the rest (decision
// 2), then make person + unit unique. The dedupe migration is replayed on a copy of the table with the old
// uniqueness (person + role + unit), filled with the rows that existed before it; the copy is dropped after.

const AT = '2026-12-21T00:00:00.000Z'
const TENANT = 'tenant-northwind'
const OTHER_TENANT = 'tenant-contoso'

type Row = { tenant_id: string; member_id: string; role_key: string; unit_id: string }

const OLD_TABLE = (name: string) => `CREATE TABLE \`${name}\` (
  \`id\` text PRIMARY KEY NOT NULL,
  \`tenant_id\` text NOT NULL,
  \`member_id\` text NOT NULL,
  \`role_key\` text NOT NULL,
  \`unit_id\` text NOT NULL,
  \`created_at\` text NOT NULL,
  CONSTRAINT "${name}_role_key" CHECK("${name}"."role_key" IN ('owner', 'admin', 'member', 'viewer'))
)`

// The dedupe migration run on `rows`, as they stood before it, in a copy of the table under another name.
async function afterDedupe(rows: readonly Row[]) {
  const name = `core_assignments_replay_${crypto.randomUUID().replaceAll('-', '')}`
  const queries = migrationQueries('shard', /_delete_duplicate_assignments\.sql$/).map((query) =>
    query.replaceAll('core_assignments', name),
  )
  await env.DB_SHARD_1.prepare(OLD_TABLE(name)).run()
  try {
    await env.DB_SHARD_1.prepare(
      `CREATE UNIQUE INDEX \`uq_${name}__old\` ON \`${name}\` (tenant_id, member_id, role_key, unit_id)`,
    ).run()
    for (const row of rows)
      await env.DB_SHARD_1.prepare(
        `INSERT INTO \`${name}\` (id, tenant_id, member_id, role_key, unit_id, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
      )
        .bind(crypto.randomUUID(), row.tenant_id, row.member_id, row.role_key, row.unit_id, AT)
        .run()
    await replay('shard', queries)
    const { results } = await env.DB_SHARD_1.prepare(
      `SELECT tenant_id, member_id, role_key, unit_id FROM \`${name}\` ORDER BY tenant_id, member_id, unit_id, role_key`,
    ).all<Row>()

    return results
  } finally {
    await env.DB_SHARD_1.prepare(`DROP TABLE IF EXISTS \`${name}\``).run()
  }
}

// An access as «person role unit», in the company of the examples unless another is given.
function row(access: string, tenant = TENANT): Row {
  const [member = '', role = '', unit = ''] = access.split(' ')

  return { tenant_id: tenant, member_id: member, role_key: role, unit_id: unit }
}

async function insertAssignment(r: Row) {
  return env.DB_SHARD_1.prepare(
    'INSERT INTO core_assignments (id, tenant_id, member_id, role_key, unit_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(crypto.randomUUID(), r.tenant_id, r.member_id, r.role_key, r.unit_id, AT)
    .run()
}

// A company root and `count` units inside it, for assignments to name.
async function unitsIn(tenant: string, count: number) {
  const insert = ({ id, parentId, path }: { id: string; parentId: string | null; path: string }) =>
    env.DB_SHARD_1.prepare(
      "INSERT INTO core_units (id, tenant_id, parent_id, name, name_key, kind, path, attributes, is_active, created_at, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, 'Sede', ?, '{}', 1, ?, ?, ?)",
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
  it.fails('@id:companies-74-12 Ana with member and admin in Sede Norte keeps only admin', async () => {
    expect(await afterDedupe([row('ana member sede-norte'), row('ana admin sede-norte')])).toEqual([
      row('ana admin sede-norte'),
    ])
  })

  it.fails('@id:companies-74-12 of three roles on one unit the strongest stays, the owner above all', async () => {
    expect(
      await afterDedupe([
        row('ana viewer sede-norte'),
        row('ana owner sede-norte'),
        row('ana member sede-norte'),
        row('bea viewer finanzas'),
        row('bea member finanzas'),
      ]),
    ).toEqual([row('ana owner sede-norte'), row('bea member finanzas')])
  })

  it.fails('@id:companies-74-12 the dedupe touches no single access, another unit, another person nor another company', async () => {
    const single = [
      row('ana admin sede-norte'),
      row('ana viewer sede-sur'),
      row('bea member sede-norte'),
      row('ana member sede-norte', OTHER_TENANT),
    ]

    expect(await afterDedupe(single)).toEqual(
      [...single].sort(
        (a, b) =>
          a.tenant_id.localeCompare(b.tenant_id) ||
          a.member_id.localeCompare(b.member_id) ||
          a.unit_id.localeCompare(b.unit_id),
      ),
    )
  })

  it.fails('@id:companies-74-12 the dedupe replays on its own result without deleting anything more', async () => {
    const once = await afterDedupe([row('ana member sede-norte'), row('ana admin sede-norte')])

    expect(await afterDedupe(once)).toEqual(once)
  })

  it.fails('@id:companies-74-11 after the migrations a second access of one person on one unit is refused, whatever its role', async () => {
    const tenant = `northwind-${crypto.randomUUID()}`
    const [unit = ''] = await unitsIn(tenant, 1)
    await insertAssignment(row(`ana member ${unit}`, tenant))

    await expect(insertAssignment(row(`ana admin ${unit}`, tenant))).rejects.toThrow()
    const { results } = await env.DB_SHARD_1.prepare(
      'SELECT role_key FROM core_assignments WHERE tenant_id = ? AND member_id = ? AND unit_id = ?',
    )
      .bind(tenant, 'ana', unit)
      .all<{ role_key: string }>()
    expect(results).toEqual([{ role_key: 'member' }])
  })

  it('@id:companies-74-11 one access in each of several units, and the same unit for another person, still fit', async () => {
    const tenant = `northwind-${crypto.randomUUID()}`
    const [sedeNorte = '', sedeSur = ''] = await unitsIn(tenant, 2)

    await insertAssignment(row(`ana member ${sedeNorte}`, tenant))
    await insertAssignment(row(`ana admin ${sedeSur}`, tenant))
    await insertAssignment(row(`bea admin ${sedeNorte}`, tenant))
  })

  it.fails('@id:companies-74-11 the unique index is on company, person and unit', async () => {
    const index = await env.DB_SHARD_1.prepare(
      "SELECT sql FROM sqlite_master WHERE type = 'index' AND name = 'uq_core_assignments__tenant_id_member_id_unit_id'",
    ).first<{ sql: string }>()
    const old = await env.DB_SHARD_1.prepare(
      "SELECT name FROM sqlite_master WHERE name = 'uq_core_assignments__tenant_id_member_id_role_key_unit_id'",
    ).first()

    expect(index?.sql).toMatch(/\(\s*`?tenant_id`?\s*,\s*`?member_id`?\s*,\s*`?unit_id`?\s*\)/)
    expect(old).toBeNull()
  })
})
