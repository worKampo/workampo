// ticket: #455
// Gives every company without a code (`alt_key`) a free one (ADR-0095 point 6), unique among companies.
// Run order of these five: users-alt-key, companies-alt-key, members-to-memberships, members-to-shards,
// memberships-main-role (each 2026-12-19-), one run after the other.
import { altKeyStatements } from './2026-12-19-users-alt-key.mjs'

// The generator lives in the users backfill, a copy of the domain rule.
export { newAltKey } from './2026-12-19-users-alt-key.mjs'

export const description = 'Give every company without a code a free one'
export const database = 'global'

export function select(limit, after) {
  return `SELECT id FROM core_companies WHERE alt_key IS NULL AND (${after} IS NULL OR id > ${after}) ORDER BY id LIMIT ${limit}`
}

export function apply(rows) {
  return altKeyStatements('core_companies', rows)
}
