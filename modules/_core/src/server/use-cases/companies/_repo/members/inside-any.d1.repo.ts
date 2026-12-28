import { type SQL, sql } from 'drizzle-orm'
import type { units } from '#server/db/schema/shard.d1'

// One bound value whatever how many: D1 takes at most 100 per query.
export const listOf = (values: readonly string[]) => sql`json_each(${JSON.stringify(values)})`

// Whether `path` is one of these paths or inside one of them.
export const insideAny = (path: SQL | typeof units.path, paths: readonly string[]) =>
  sql`EXISTS (SELECT 1 FROM ${listOf(paths)} AS top WHERE substr(${path}, 1, length(top.value)) = top.value)`
