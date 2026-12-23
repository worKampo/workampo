import { type SQL, sql } from 'drizzle-orm'
import type { HistoryFilters } from '#domain/companies/history/history-sources/history-sources'
import type { MembershipStatus } from '#domain/companies/permissions/membership/membership'
import { units } from '#server/db/schema/shard.d1'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'
import {
  entryColumns,
  type HistoryPage,
  oneOf,
  order,
  parsed,
  SAME_REQUEST,
  within,
} from './history-page.d1.repo'

// Without statistics SQLite would take the index of dates for every filter, so each query names its own.
const DATE = sql.raw('INDEXED BY idx_core_audit_events__tenant_id_created_at')
const TARGET = sql.raw('INDEXED BY idx_core_audit_events__tenant_id_target_id_created_at')
const ACTOR = sql.raw('INDEXED BY idx_core_audit_events__tenant_id_actor_id_created_at')
const ACTION = sql.raw('INDEXED BY idx_core_audit_events__tenant_id_action_created_at')
const REQUEST = sql.raw('INDEXED BY idx_core_audit_events__tenant_id_request_id')
const UNIT = sql.raw('INDEXED BY idx_core_audit_event_units__tenant_id_unit_id_created_at')

const touchedColumns = {
  eventId: sql<string>`u.event_id`.as('event_id'),
  id: sql<string>`u.unit_id`.as('unit_id'),
  name: sql<string | null>`u.unit_name`.as('unit_name'),
  isDirect: sql<number>`u.is_direct`.as('is_direct'),
  // How deep it is in the tree today: null when it is not there any more.
  depth: sql<number | null>`length(t.path) - length(replace(t.path, '/', ''))`.as('depth'),
}

const touchedBy = (page: SQL): SQL => sql`(${page}) e
  CROSS JOIN core_audit_event_units u ON u.event_id = e.id
  LEFT JOIN core_units t ON t.id = u.unit_id AND t.tenant_id = u.tenant_id`

const memberColumns = {
  userId: sql<string>`m.user_id`.as('user_id'),
  name: sql<string | null>`m.name`.as('name'),
  status: sql<MembershipStatus>`m.status`.as('status'),
}

type Read = HistoryPage & { filters: HistoryFilters }

// The company's own entries, in its shard. Support's are in `support-history.d1.repo.ts`.
export async function historyRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // A page with what names it, in one batch: its entries, the units each touches with the name they had then,
    // and the people in them who are still in the company. In no order: the caller sorts them with support's.
    read: async (read: Read) => {
      const page = pageOf(read)
      const [entries, touched, people] = await db.batch([
        db
          .select({ ...entryColumns, actorId: sql<string>`e.actor_id`.as('actor_id') })
          .from(sql`(${page}) e`),
        db
          .select(touchedColumns)
          .from(touchedBy(page))
          // The ones above come only when a change names them, as the unit a move leaves.
          .where(
            sql`u.tenant_id = ${read.tenantId} AND (u.is_direct = 1 OR instr(e.changes, u.unit_id) > 0)`,
          ),
        db
          .select(memberColumns)
          .from(sql`core_members m`)
          .where(sql`m.tenant_id = ${read.tenantId} AND m.user_id IN (${userIdsIn(page)})`),
      ])

      return { entries: entries.map(parsed), units: touched, people }
    },

    // One entry and the others of its request, the newest first, with what names them, in one batch: every unit the
    // entry holds, the ones the others touch, the people in all of them who are still in the company, and the path
    // those units have today. No entries: there is none with that id in this company.
    entry: async ({ tenantId, id }: { tenantId: string; id: string }) => {
      const page = requestOf({ tenantId, id })
      const [entries, touched, people, paths] = await db.batch([
        db
          .select({ ...entryColumns, actorId: sql<string>`e.actor_id`.as('actor_id') })
          .from(sql`(${page}) e`),
        db
          .select(touchedColumns)
          .from(touchedBy(page))
          .where(
            sql`u.tenant_id = ${tenantId} AND (e.id = ${id} OR u.is_direct = 1 OR instr(e.changes, u.unit_id) > 0)`,
          ),
        db
          .select(memberColumns)
          .from(sql`core_members m`)
          .where(sql`m.tenant_id = ${tenantId} AND m.user_id IN (${userIdsIn(page)})`),
        db
          .select({ id: units.id, path: units.path })
          .from(units)
          .where(
            sql`${units.tenantId} = ${tenantId} AND ${units.id} IN (
              SELECT unit_id FROM core_audit_event_units WHERE event_id = ${id} AND tenant_id = ${tenantId})`,
          ),
      ])

      return { entries: entries.map(parsed), units: touched, people, paths }
    },

    // People of the company that none of its own entries names: only support's do.
    members: ({ tenantId, userIds }: { tenantId: string; userIds: readonly string[] }) =>
      db
        .select(memberColumns)
        .from(sql`core_members m`)
        .where(sql`m.tenant_id = ${tenantId} AND ${oneOf(sql`m.user_id`, userIds)}`),

    // The names of today, for a unit an entry names without having touched it.
    unitNames: ({ tenantId, ids }: { tenantId: string; ids: readonly string[] }) =>
      db
        .select({ id: units.id, name: units.name })
        .from(units)
        .where(sql`${units.tenantId} = ${tenantId} AND ${oneOf(sql`${units.id}`, ids)}`),
  }
}

// What `entryColumns` and `userIdsIn` read of a page.
const PAGE = sql.raw(
  ['id', 'created_at', 'action', 'target_type', 'target_id', 'actor_id', 'changes', 'consequences']
    .map((column) => `e.${column}`)
    .join(', '),
)

// The entry, then the newest of the others written by its request.
const requestOf = ({ tenantId, id }: { tenantId: string; id: string }): SQL => sql`
  SELECT * FROM (SELECT ${PAGE} FROM core_audit_events e WHERE e.id = ${id} AND e.tenant_id = ${tenantId})
  UNION ALL
  SELECT * FROM (SELECT ${PAGE} FROM core_audit_events e ${REQUEST}
    WHERE e.tenant_id = ${tenantId} AND e.id <> ${id} AND e.request_id = (
      SELECT o.request_id FROM core_audit_events o WHERE o.id = ${id} AND o.tenant_id = ${tenantId})
    ORDER BY e.created_at DESC, e.id DESC LIMIT ${SAME_REQUEST})`

// One filter leads, by its index, the narrowest first; the others are checked on the rows it finds in the period.
function pageOf({ tenantId, filters, limit, ...page }: Read): SQL {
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

// The user ids a page names: who did each change, who it is about, who gained or lost access, and the people
// among its values.
const userIdsIn = (page: SQL): SQL => sql`
  WITH page AS MATERIALIZED (${page})
  SELECT actor_id FROM page
  UNION SELECT target_id FROM page WHERE target_type = 'member'
  UNION SELECT json_extract(c.value, '$.userId') FROM page, json_each(page.consequences) c
  UNION SELECT v.value FROM page, json_each(page.changes) c,
    json_each(json_array(json_extract(c.value, '$.before'), json_extract(c.value, '$.after'))) v
    WHERE json_extract(c.value, '$.type') = 'person'`
