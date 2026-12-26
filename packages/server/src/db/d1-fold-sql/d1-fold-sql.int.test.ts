import { env } from 'cloudflare:workers'
import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { beforeAll, describe, expect, it } from 'vitest'
import { listOrderBy, listSearch } from '../d1-list-sql/d1-list-sql'
import { foldedColumn, foldedText } from './d1-fold-sql'

const people = sqliteTable('fold_sql_people', {
  id: integer('id').primaryKey(),
  name: text('name'),
})
const db = drizzle(env.DB_SHARD_1)
const name = foldedColumn(people.name)

const search = async (q: string) =>
  (
    await db
      .select({ id: people.id })
      .from(people)
      .where(listSearch(name, foldedText(q)))
      .orderBy(people.id)
  ).map(({ id }) => id)

describe('foldedColumn and foldedText', () => {
  beforeAll(async () => {
    await env.DB_SHARD_1.exec(
      "CREATE TABLE fold_sql_people (id INTEGER PRIMARY KEY, name TEXT); INSERT INTO fold_sql_people VALUES (1,'Álvaro Ñíguez'),(2,'alba'),(3,'ZOË'),(4,'Иван'),(5,'Bea'),(6,NULL),(7,'Łukasz Čech'),(8,'Ștefan Øster'),(9,'Yvonne')",
    )
  })

  it.each([
    ['alvaro', [1]],
    ['ÁLVARO', [1]],
    ['niguez', [1]],
    ['Ñi', [1]],
    ['zoe', [3]],
    ['álba', [2]],
    // A letter typed as its base and a loose accent.
    ['A\u0301lvaro', [1]],
    ['lukasz cech', [7]],
    ['ČECH', [7]],
    ['łukasz', [7]],
    ['stefan ø', [8]],
    ['ÿVONNE', [9]],
    ['ŸVONNE', [9]],
    // Another script matches itself.
    ['Иван', [4]],
    ['nobody', []],
  ])('@id:companies-410-12 finds %s whatever its case and accents', async (q, found) => {
    expect(await search(q)).toEqual(found)
  })

  it('@id:companies-410-12 folds the column and the typed text to the same letters', async () => {
    const typed = 'ÁÀÂÄÃÅĂÇČÉÈÊËÍÌÎÏŁÑÓÒÔÖÕØŠȘȚÚÙÛÜÝŸŽáàâäãåăçčéèêëíìîïłñóòôöõøšșțúùûüýÿž'
    const [row] = await db.select({ folded: foldedColumn(sql`${typed}`).as('folded') }).from(people)

    expect(row?.folded).toBe(
      'aaaaaaacceeeeiiiilnoooooosstuuuuyyzaaaaaaacceeeeiiiilnoooooosstuuuuyyz',
    )
    expect(foldedText(typed)).toBe(row?.folded)
  })

  it('sorts an accented name beside the plain ones', async () => {
    const rows = await db
      .select({ id: people.id })
      .from(people)
      .orderBy(...listOrderBy('name', { columns: { name: { column: name } }, id: people.id }))

    expect(rows.map(({ id }) => id)).toEqual([2, 1, 5, 7, 8, 9, 3, 4, 6])
  })
})
