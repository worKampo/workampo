// Used only by backfill.test.mjs: reads members in DB_GLOBAL and writes them in each shard (ticket #455).
import { sqlLiteral } from '../_shared/d1.mjs'

export const description = 'Copy the global members of each shard into that shard'
export const database = 'shard'
export const source = 'global'

// biome-ignore lint/complexity/useMaxParams: the backfill contract calls select(limit, after, binding).
export function select(limit, after, binding) {
  return `SELECT m.id, m.user_id FROM core_user_membership m JOIN core_company c ON c.id = m.tenant_id JOIN core_shard s ON s.id = c.shard_id WHERE s.binding_name = ${sqlLiteral(binding)} AND (${after} IS NULL OR m.id > ${after}) ORDER BY m.id LIMIT ${limit}`
}

export function apply(rows) {
  return rows.map(
    (row) =>
      `INSERT INTO core_member (id, user_id) VALUES (${sqlLiteral(row.id)}, ${sqlLiteral(row.user_id)}) ON CONFLICT DO NOTHING`,
  )
}
