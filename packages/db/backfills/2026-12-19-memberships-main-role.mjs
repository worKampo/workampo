// ticket: #455
// Fills the index's main role (core_user_membership.main_role, ADR-0095 point 3), which the data migration
// copied as NULL: the strongest role each member holds on the company's root unit, read from the
// shard's core_member_access. A membership that already has one keeps it, and a row is written only in the
// company the shard read it from. Run it after 2026-12-19-members-to-memberships, which copies into the
// index the members it still lacks.
// Run order of these five: users-alt-key, companies-alt-key, members-to-memberships, members-to-shards,
// memberships-main-role (each 2026-12-19-), one run after the other.
import { sqlLiteral } from '../../../scripts/db/_shared/d1.mjs'

export const description = "Fill each membership's main role from its accesses on the root unit"
export const database = 'global'
export const source = 'shard'

// Strongest first.
const ROLES = ['owner', 'admin', 'member', 'viewer']
const rank = ROLES.map((role, i) => `WHEN '${role}' THEN ${i}`).join(' ')
const role = ROLES.map((name, i) => `WHEN ${i} THEN '${name}'`).join(' ')

// The member id of the shard is the id of its row in the index.
export function select(limit, after) {
  return `SELECT a.member_id AS id, a.tenant_id, CASE MIN(CASE a.role_key ${rank} END) ${role} END AS main_role FROM core_member_access a JOIN core_unit u ON u.id = a.unit_id AND u.tenant_id = a.tenant_id AND u.parent_id IS NULL WHERE (${after} IS NULL OR a.member_id > ${after}) GROUP BY a.member_id, a.tenant_id ORDER BY a.member_id LIMIT ${limit}`
}

export function apply(rows) {
  return rows.map(
    (row) =>
      `UPDATE core_user_membership SET main_role = ${sqlLiteral(row.main_role)} WHERE id = ${sqlLiteral(row.id)} AND tenant_id = ${sqlLiteral(row.tenant_id)} AND main_role IS NULL`,
  )
}
