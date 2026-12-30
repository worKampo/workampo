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

// ADR-0097: the core's tables carry `core_`, and their indexes name the table.
it('every table and index of DB_GLOBAL carries the core prefix', async () => {
  expect(await unprefixed(env.DB_GLOBAL)).toEqual([])
})

it('every table and index of a shard carries the core prefix', async () => {
  expect(await unprefixed(env.DB_SHARD_1)).toEqual([])
})

// The rename recreates the indexes by hand: one root per company, any number of children.
it('the unique index of a company root unit stays unique and partial after the rename', async () => {
  const index = await env.DB_SHARD_1.prepare(
    "SELECT sql FROM sqlite_master WHERE name = 'uq_core_unit__tenant_id'",
  ).first<{ sql: string }>()
  expect(index?.sql).toMatch(/^CREATE UNIQUE INDEX .* WHERE "core_unit"\."parent_id" IS NULL$/)
})
