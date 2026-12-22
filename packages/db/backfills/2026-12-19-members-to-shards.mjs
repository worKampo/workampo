// ticket: #455
// Copies each company's members from DB_GLOBAL to the company's shard, with the person's copy (ADR-0095
// points 4 and 5): one shard core_members row per legacy global core_members row, with the same id. Run
// it after 2026-12-19-users-alt-key, so the copy takes the person's code; run earlier, a later rerun
// fills the code the copy still lacks.
// Run order of these five: users-alt-key, companies-alt-key, members-to-memberships, members-to-shards,
// memberships-main-role (each 2026-12-19-), one run after the other.
import { sqlLiteral } from '../../../scripts/db/_shared/d1.mjs'

export const description = "Copy each company's members, with the person's data, to its shard"
export const database = 'shard'
export const source = 'global'

const COLUMNS = [
  'id',
  'tenant_id',
  'user_id',
  'status',
  'name',
  'email',
  'avatar_key',
  'alt_key',
  'copied_at',
  'created_at',
  'updated_at',
  'updated_by',
]

// The legacy members hold every membership: the index was copied from them, and the version before
// this one wrote only them. The copy is dated by the person's last change.
// biome-ignore lint/complexity/useMaxParams: the backfill contract calls select(limit, after, binding).
export function select(limit, after, binding) {
  return `SELECT m.id, m.tenant_id, m.user_id, m.status, u.name, u.email, u.avatar_key, u.alt_key, u.updated_at AS copied_at, m.created_at, m.updated_at, m.updated_by FROM core_members m JOIN core_users u ON u.id = m.user_id JOIN core_companies c ON c.id = m.tenant_id JOIN core_shards s ON s.id = c.shard_id WHERE s.binding_name = ${sqlLiteral(binding)} AND (${after} IS NULL OR m.id > ${after}) ORDER BY m.id LIMIT ${limit}`
}

// One insert for the batch, to keep the command short. A member already in the shard is left as it is,
// except a code its copy still lacks. A member is copied only where its company's root unit is in the
// shard: the root and the member land in one batch, so a company without its root is half-created (its
// shard batch never landed) and keeps no member, which lets its creator complete it on opening it. A
// later run copies the others once the root is there.
export function apply(rows) {
  if (!rows.length) return []
  const values = rows.map(
    (row) => `(${COLUMNS.map((column) => sqlLiteral(row[column])).join(', ')})`,
  )
  const picked = COLUMNS.map((_, index) => `column${index + 1}`).join(', ')
  const tenantId = `column${COLUMNS.indexOf('tenant_id') + 1}`
  return [
    `INSERT INTO core_members (${COLUMNS.join(', ')}) SELECT ${picked} FROM (VALUES ${values.join(', ')}) WHERE EXISTS (SELECT 1 FROM core_units u WHERE u.tenant_id = ${tenantId} AND u.parent_id IS NULL) ON CONFLICT (id) DO UPDATE SET alt_key = excluded.alt_key WHERE core_members.alt_key IS NULL ON CONFLICT DO NOTHING`,
  ]
}
