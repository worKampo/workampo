import { type SQL, sql } from 'drizzle-orm'
import type { HistoryFilters } from '#domain/companies/history/history-sources/history-sources'
import {
  ACTOR,
  type HistoryPage,
  oneOf,
  order,
  SAME_REQUEST,
  TARGET,
  within,
} from './history-page.d1.repo'

// The SQL of the entries `history.d1.repo.ts` reads from the shard: a page of them, or one with the others of its request.

// Without statistics SQLite would take the index of dates for every filter, so each query names its own.
const DATE = sql.raw('INDEXED BY idx_core_audit_events__tenant_id_created_at')
const ACTION = sql.raw('INDEXED BY idx_core_audit_events__tenant_id_action_created_at')
const REQUEST = sql.raw('INDEXED BY idx_core_audit_events__tenant_id_request_id')
const UNIT = sql.raw('INDEXED BY idx_core_audit_event_units__tenant_id_unit_id_created_at')

export type Read = HistoryPage & { filters: HistoryFilters }

// What `entryColumns` and `userIdsIn` read of a page.
const COLUMNS = [
  'id',
  'created_at',
  'action',
  'target_type',
  'target_id',
  'actor_id',
  'changes',
  'consequences',
  'undoes_id',
]
const PAGE = sql.raw(
  `${COLUMNS.map((column) => `e.${column}`).join(', ')},
    (SELECT undone.actor_id FROM core_audit_events undone WHERE undone.id = e.undoes_id AND undone.tenant_id = e.tenant_id) AS undone_by`,
)

// The entry, then the newest of the others written by its request.
export const requestOf = ({ tenantId, id }: { tenantId: string; id: string }): SQL => sql`
  SELECT * FROM (SELECT ${PAGE} FROM core_audit_events e WHERE e.id = ${id} AND e.tenant_id = ${tenantId})
  UNION ALL
  SELECT * FROM (SELECT ${PAGE} FROM core_audit_events e ${REQUEST}
    WHERE e.tenant_id = ${tenantId} AND e.id <> ${id} AND e.request_id = (
      SELECT o.request_id FROM core_audit_events o WHERE o.id = ${id} AND o.tenant_id = ${tenantId})
    ORDER BY e.created_at DESC, e.id DESC LIMIT ${SAME_REQUEST})`

// One filter leads, by its index, the narrowest first; the others are checked on the rows it finds in the period.
export function pageOf({ tenantId, filters, limit, ...page }: Read): SQL {
  const { areas, actions, actorIds, targetIds, unitIds } = filters
  const checks = [sql`e.tenant_id = ${tenantId}`]
  if (targetIds.length > 0) checks.push(oneOf(sql`e.target_id`, targetIds))
  if (actorIds.length > 0) checks.push(oneOf(sql`e.actor_id`, actorIds))
  if (actions.length > 0) checks.push(oneOf(sql`e.action`, actions))
  if (areas.length > 0) checks.push(inAreas(areas))

  if (unitIds.length > 0 && targetIds.length === 0 && actorIds.length === 0) {
    const position = { at: sql`u.created_at`, id: sql`u.event_id` }
    // An entry comes once per unit it touches; with one unit, once, and grouping would only sort.
    const once = unitIds.length > 1 ? sql`GROUP BY u.created_at, u.event_id` : sql``
    return sql`SELECT ${PAGE} FROM core_audit_event_units u ${UNIT} CROSS JOIN core_audit_events e ON e.id = u.event_id
      WHERE u.tenant_id = ${tenantId} AND ${oneOf(sql`u.unit_id`, unitIds)} AND ${within(position, { ...filters, ...page })}
        AND ${sql.join(checks, sql` AND `)}
      ${once} ORDER BY ${order(position, page)} LIMIT ${limit}`
  }

  if (unitIds.length > 0)
    // `+` keeps the index to the entry: it touches few units, and the filter may name many.
    checks.push(sql`EXISTS (SELECT 1 FROM core_audit_event_units u
      WHERE u.event_id = e.id AND +u.tenant_id = ${tenantId} AND ${oneOf(sql`+u.unit_id`, unitIds)})`)
  const position = { at: sql`e.created_at`, id: sql`e.id` }

  return sql`SELECT ${PAGE} FROM core_audit_events e ${leadOf(filters)}
    WHERE ${sql.join(checks, sql` AND `)} AND ${within(position, { ...filters, ...page })}
    ORDER BY ${order(position, page)} LIMIT ${limit}`
}

function leadOf({ targetIds, actorIds, actions }: HistoryFilters): SQL {
  if (targetIds.length > 0) return TARGET
  if (actorIds.length > 0) return ACTOR
  return actions.length > 0 ? ACTION : DATE
}

// The area of an event is its key up to the second dot, as `areaOf` says. Compared whole, the list is read once and
// not for every row.
const inAreas = (areas: readonly string[]): SQL => sql`substr(e.action, 1, instr(e.action, '.')
  + instr(substr(e.action, instr(e.action, '.') + 1), '.') - 1) IN (SELECT value FROM json_each(${JSON.stringify(areas)}))`

// The user ids a page names: who did each change and the one it undid, who it is about, who gained or lost access, and
// the people among its values.
export const userIdsIn = (page: SQL): SQL => sql`
  WITH page AS MATERIALIZED (${page})
  SELECT actor_id FROM page
  UNION SELECT undone_by FROM page WHERE undone_by IS NOT NULL
  UNION SELECT target_id FROM page WHERE target_type = 'member'
  UNION SELECT json_extract(c.value, '$.userId') FROM page, json_each(page.consequences) c
  UNION SELECT v.value FROM page, json_each(page.changes) c,
    json_each(json_array(json_extract(c.value, '$.before'), json_extract(c.value, '$.after'))) v
    WHERE json_extract(c.value, '$.type') = 'person'`
