import { env } from 'cloudflare:workers'
import { expect, it } from 'vitest'

// D1's own tables (`_cf_…`, `d1_migrations`) and SQLite's are not the core's.
async function unprefixed(db: D1Database) {
  const { results } = await db
    .prepare(
      "SELECT type, name FROM sqlite_master WHERE type IN ('table', 'index') AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name <> 'd1_migrations'",
    )
    .all<{ type: string; name: string }>()
  return results
    .filter(({ type, name }) =>
      type === 'table' ? !name.startsWith('core_') : !/^(idx|uq)_core_/.test(name),
    )
    .map(({ name }) => name)
}

// ADR-0079: the core's tables carry `core_`, and their indexes name the table.
it.fails('every table and index of DB_GLOBAL carries the core prefix', async () => {
  expect(await unprefixed(env.DB_GLOBAL)).toEqual([])
})

it.fails('every table and index of a shard carries the core prefix', async () => {
  expect(await unprefixed(env.DB_SHARD_1)).toEqual([])
})
