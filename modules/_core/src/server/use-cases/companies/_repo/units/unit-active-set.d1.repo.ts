import { type SQL, sql } from 'drizzle-orm'

// A guard for a write that must still find, on, exactly the units its caller checked: those of the company at
// `path` and inside it, or at `path` and above it, compared by id in id order. A concurrent deactivation or
// reactivation in between changes that set, and the write that carries it writes nothing. One bound value
// for the set, whatever its size.
export const activeSetIs = (
  { tenantId, path, side }: { tenantId: string; path: string; side: 'inside' | 'above' },
  ids: readonly string[],
): SQL => {
  const near =
    side === 'inside'
      ? sql`substr(a.path, 1, length(${path})) = ${path}`
      : sql`substr(${path}, 1, length(a.path)) = a.path`

  return sql`coalesce((SELECT group_concat(id, ',') FROM (SELECT a.id FROM core_units a WHERE a.tenant_id = ${tenantId} AND a.is_active = 1 AND ${near} ORDER BY a.id)), '') = ${[...ids].sort().join(',')}`
}
