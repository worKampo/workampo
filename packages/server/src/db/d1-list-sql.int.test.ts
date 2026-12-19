import { env } from 'cloudflare:workers'
import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { beforeAll, describe, expect, it } from 'vitest'
import { listOrderBy, listSearch } from './d1-list-sql'

const items = sqliteTable('list_sql_items', {
  id: integer('id').primaryKey(),
  name: text('name'),
  status: text('status'),
})

const columns = {
  name: { column: items.name },
  status: { column: items.status, states: ['draft', 'active', 'closed'] },
}

const db = drizzle(env.DB_SHARD_1)

async function ids(sort: string, q = '') {
  const rows = await db
    .select({ id: items.id })
    .from(items)
    .where(listSearch(items.name, q))
    .orderBy(...listOrderBy(sort, { columns, id: items.id }))
  return rows.map((row) => row.id)
}

describe('listOrderBy and listSearch', () => {
  beforeAll(async () => {
    await env.DB_SHARD_1.exec(
      "CREATE TABLE list_sql_items (id INTEGER PRIMARY KEY, name TEXT, status TEXT); INSERT INTO list_sql_items VALUES (1,'beta','closed'),(2,NULL,'draft'),(3,'alpha','active'),(4,'','active'),(5,'beta','draft'),(6,'gamma',NULL),(7,'100%','')",
    )
  })

  it('@id:companies-91-3 sorts ascending with NULL and empty values last, ties by id', async () => {
    expect(await ids('name')).toEqual([7, 3, 1, 5, 6, 2, 4])
  })

  it('@id:companies-91-3 sorts descending with NULL and empty values still last, ties by id', async () => {
    expect(await ids('-name')).toEqual([6, 1, 5, 3, 7, 2, 4])
  })

  it('@id:companies-91-3 sorts a state column by the order of its states', async () => {
    expect(await ids('status')).toEqual([2, 5, 3, 4, 1, 6, 7])
    expect(await ids('-status')).toEqual([1, 3, 4, 2, 5, 6, 7])
  })

  it('@id:companies-91-3 refuses a column that is not declared', () => {
    expect(() => listOrderBy('secret', { columns, id: items.id })).toThrow()
    expect(() => listOrderBy('-secret', { columns, id: items.id })).toThrow()
  })

  it('@id:companies-91-3 adds no condition for an empty search', () => {
    expect(listSearch(items.name, '')).toBeUndefined()
  })

  it('@id:companies-91-3 searches a part of the value, ignoring ASCII case', async () => {
    expect(await ids('name', 'ETA')).toEqual([1, 5])
  })

  it('@id:companies-91-3 matches %, _ and backslash literally', async () => {
    expect(await ids('name', '%')).toEqual([7])
    expect(await ids('name', '_')).toEqual([])
    expect(await ids('name', '\\')).toEqual([])
    expect(await db.all(sql`SELECT 1 WHERE 'a_c' LIKE ${'%a\\_c%'} ESCAPE '\\'`)).toHaveLength(1)
  })
})
