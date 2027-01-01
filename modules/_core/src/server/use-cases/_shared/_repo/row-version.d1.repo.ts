import { eq, type SQL, sql } from 'drizzle-orm'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'

// The version of a row several people edit: born at 1, one more with each change of the row. A table that is edited
// has the column `version`, each of its writes sets `nextVersion`, and the one of a field also asks `isVersion`, in the
// same statement, so of two changes read at the same version one writes (ADR-0098).

// The row is still the one the change was made on; no condition for a change that does not say it.
export const isVersion = (column: SQLiteColumn, version: number | undefined): SQL | undefined =>
  version === undefined ? undefined : eq(column, version)

export const nextVersion = (column: SQLiteColumn): SQL<number> => sql<number>`${column} + 1`
