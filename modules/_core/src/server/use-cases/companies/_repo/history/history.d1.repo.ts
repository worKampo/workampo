import { type SQL, sql } from 'drizzle-orm'
import { units } from '#server/db/schema/shard.d1'
import { invitations } from '#server/db/schema/shard-invitations.d1'
import { isLastChange } from '../../../_shared/_repo/audit-event.d1.repo'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'
import { entryColumns, memberColumns, oneOf, parsed } from './history-page.d1.repo'
import { pageOf, type Read, requestOf, userIdsIn } from './own-history-page.d1.repo'

// How deep a path is; null for no path.
const depthOf = (path: SQL) =>
  sql<number | null>`length(${path}) - length(replace(${path}, '/', ''))`.as('depth')

const ownColumns = {
  ...entryColumns,
  actorId: sql<string>`e.actor_id`.as('actor_id'),
  undoesId: sql<string | null>`e.undoes_id`.as('undoes_id'),
  undoneBy: sql<string | null>`e.undone_by`.as('undone_by'),
}

// `undoes`: the entry this one undid, and who had made it.
const ownEntry = <
  Row extends {
    changes: string
    consequences: string
    undoesId: string | null
    undoneBy: string | null
  },
>({
  undoesId,
  undoneBy,
  ...row
}: Row) => ({
  ...parsed(row),
  undoes: undoesId !== null && undoneBy !== null ? { id: undoesId, actorId: undoneBy } : null,
})

const touchedColumns = {
  eventId: sql<string>`u.event_id`.as('event_id'),
  id: sql<string>`u.unit_id`.as('unit_id'),
  name: sql<string | null>`u.unit_name`.as('unit_name'),
  isDirect: sql<number>`u.is_direct`.as('is_direct'),
  // How deep it is in the tree today: null when it is not there any more.
  depth: depthOf(sql`t.path`),
}

const touchedBy = (page: SQL): SQL => sql`(${page}) e
  CROSS JOIN core_audit_event_units u ON u.event_id = e.id
  LEFT JOIN core_units t ON t.id = u.unit_id AND t.tenant_id = u.tenant_id`

// The company's own entries, in its shard. Support's are in `support-history.d1.repo.ts`.
export async function historyRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // A page with what names it, in one batch: its entries, the units each touches with the name they had then,
    // and the people in them who are still in the company. In no order: the caller sorts them with support's.
    read: async (read: Read) => {
      const page = pageOf(read)
      const [entries, touched, people] = await db.batch([
        db.select(ownColumns).from(sql`(${page}) e`),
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

      return { entries: entries.map(ownEntry), units: touched, people }
    },

    // One entry and the others of its request, the newest first, with what names them, in one batch: every unit the
    // entry holds with its path then, the ones the others touch, the people in all of them who are still in the
    // company, and the path of today of the units stored without one. No entries: there is none with that id in this
    // company.
    entry: async ({ tenantId, id }: { tenantId: string; id: string }) => {
      const page = requestOf({ tenantId, id })
      const [entries, touched, people, paths, [undo]] = await db.batch([
        db.select(ownColumns).from(sql`(${page}) e`),
        db
          .select({
            ...touchedColumns,
            // As deep as it was then, so its units keep their order too.
            depth: depthOf(sql`coalesce(u.unit_path, t.path)`),
            path: sql<string | null>`u.unit_path`.as('unit_path'),
          })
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
              SELECT unit_id FROM core_audit_event_units WHERE event_id = ${id} AND tenant_id = ${tenantId} AND unit_path IS NULL)`,
          ),
        // What decides whether it can be undone: if nothing changed its datum later, and its unit today.
        db
          .select({
            path: sql<string | null>`t.path`.as('unit_path'),
            name: sql<string | null>`t.name`.as('unit_name'),
            kind: sql<string | null>`t.kind`.as('unit_kind'),
            isLast: sql<number>`${isLastChange({
              tenantId,
              id: sql`e.id`,
              action: sql`e.action`,
              targetId: sql`e.target_id`,
            })}`.as('is_last'),
          })
          .from(
            sql`core_audit_events e LEFT JOIN core_units t ON t.id = e.target_id AND t.tenant_id = e.tenant_id`,
          )
          .where(sql`e.id = ${id} AND e.tenant_id = ${tenantId}`),
      ])

      return {
        entries: entries.map(ownEntry),
        units: touched,
        people,
        paths,
        undo: {
          unit: undo?.path && undo.kind ? { ...undo, path: undo.path, kind: undo.kind } : null,
          isLast: undo?.isLast === 1,
        },
      }
    },

    // People of the company that none of its own entries names: only support's do.
    members: ({ tenantId, userIds }: { tenantId: string; userIds: readonly string[] }) =>
      db
        .select(memberColumns)
        .from(sql`core_members m`)
        .where(sql`m.tenant_id = ${tenantId} AND ${oneOf(sql`m.user_id`, userIds)}`),

    // Who was invited, by the id of their invitation, whatever became of it.
    invited: ({ tenantId, ids }: { tenantId: string; ids: readonly string[] }) =>
      db
        .select({ id: invitations.id, email: invitations.email })
        .from(invitations)
        .where(
          sql`${invitations.tenantId} = ${tenantId} AND ${oneOf(sql`${invitations.id}`, ids)}`,
        ),

    // The names of today, for a unit an entry names without having touched it.
    unitNames: ({ tenantId, ids }: { tenantId: string; ids: readonly string[] }) =>
      db
        .select({ id: units.id, name: units.name })
        .from(units)
        .where(sql`${units.tenantId} = ${tenantId} AND ${oneOf(sql`${units.id}`, ids)}`),
  }
}
