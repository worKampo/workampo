import { type SQL, type SQLWrapper, sql } from 'drizzle-orm'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'

export type ListColumn = {
  column: SQLiteColumn | SQL
  // A column of states sorts by the position of its value here, not alphabetically.
  states?: readonly string[]
}

// Empty values (NULL or '') last in both directions, then the value, then `id` to break ties.
export function listOrderBy(
  sort: string,
  { columns, id }: { columns: Record<string, ListColumn>; id: SQLiteColumn | SQL },
): SQL[] {
  const descending = sort.startsWith('-')
  const name = descending ? sort.slice(1) : sort
  const spec = Object.hasOwn(columns, name) ? columns[name] : undefined
  if (!spec) throw new Error(`The sort column ${name} is not one the list declares`)
  const { column, states } = spec
  const direction = descending ? sql`DESC` : sql`ASC`
  const empty = sql`CASE WHEN ${column} IS NULL OR ${column} = '' THEN 1 ELSE 0 END`
  // '' counts as NULL here, so the empty values tie and `id` orders them.
  const filled = sql`NULLIF(${column}, '')`
  const value = states ? position(filled, states) : filled
  return [empty, sql`${value} ${direction}`, sql`${id} ASC`]
}

function position(column: SQLWrapper, states: readonly string[]): SQL {
  const whens = states.map((state, index) => sql`WHEN ${state} THEN ${index}`)
  return sql`CASE ${column} ${sql.join(whens, sql` `)} ELSE ${states.length} END`
}

// Not LIKE: D1 refuses a LIKE pattern over 50 bytes ("pattern too complex"), and `q` may hold 100 characters.
// `instr` takes `%`, `_` and `\` as themselves; lower() folds ASCII only.
export function listSearch(column: SQLiteColumn | SQL, q: string): SQL | undefined {
  if (q === '') return undefined
  return sql`instr(lower(${column}), lower(${q})) > 0`
}
