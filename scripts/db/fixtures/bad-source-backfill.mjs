// Used only by backfill.test.mjs: a source that is neither global nor shard (ticket #455).
export const description = 'A backfill whose source is not a database kind'
export const database = 'shard'
export const source = 'elsewhere'

export function select(limit, after) {
  return `SELECT id FROM core_members WHERE (${after} IS NULL OR id > ${after}) ORDER BY id LIMIT ${limit}`
}

export function apply() {
  return []
}
