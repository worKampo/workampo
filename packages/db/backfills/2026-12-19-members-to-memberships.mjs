// ticket: #455
// Copies into the index (core_user_membership, ADR-0095 point 3) every legacy global core_members row it
// still lacks, as the data migration 0025 does: same id, no main role yet. It covers the deploy window,
// the companies the version before this one created after the migration ran, or during a rollback.
// Run it before 2026-12-19-memberships-main-role, which fills the main role of the rows it copies.
// Run order of these five: users-alt-key, companies-alt-key, members-to-memberships, members-to-shards,
// memberships-main-role (each 2026-12-19-), one run after the other.
import { sqlLiteral } from '../../../scripts/db/_shared/d1.mjs'

export const description = 'Copy into the index the legacy members it still lacks'
export const database = 'global'

const COLUMNS = ['id', 'tenant_id', 'user_id', 'status', 'created_at', 'updated_at', 'updated_by']

// Source and target are the same DB_GLOBAL, so the select keeps only what the index still lacks.
export function select(limit, after) {
  return `SELECT ${COLUMNS.map((column) => `m.${column}`).join(', ')} FROM core_members m WHERE NOT EXISTS (SELECT 1 FROM core_user_membership x WHERE x.id = m.id) AND (${after} IS NULL OR m.id > ${after}) ORDER BY m.id LIMIT ${limit}`
}

// One insert for the batch. A membership already in the index is left as it is.
export function apply(rows) {
  if (!rows.length) return []
  const values = rows.map(
    (row) => `(${COLUMNS.map((column) => sqlLiteral(row[column])).join(', ')}, NULL)`,
  )
  return [
    `INSERT INTO core_user_membership (${COLUMNS.join(', ')}, main_role) VALUES ${values.join(', ')} ON CONFLICT DO NOTHING`,
  ]
}
