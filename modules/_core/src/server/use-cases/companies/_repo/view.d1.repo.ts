import { newId } from '@workampo/server/crypto/uuid'
import { and, asc, eq, sql } from 'drizzle-orm'
import { nameKey } from '#domain/companies/units/unit-name/unit-name'
import {
  type ViewState,
  type ViewTable,
  viewStateSchema,
} from '#domain/companies/views/saved-view/saved-view'
import { members } from '#server/db/schema/shard.d1'
import { lastViews, views } from '#server/db/schema/shard-views.d1'
import { rowExists, selectRow } from '../../_shared/_repo/audit-event.d1.repo'
import { shardClient } from '../../_shared/_repo/shard.d1.repo'

// The person in the company whose views these are.
export type ViewOwner = { tenantId: string; memberId: string }

const columns = { id: views.id, name: views.name, state: views.state }

const viewOf = ({ state, ...row }: { id: string; name: string; state: string }) => ({
  ...row,
  state: viewStateSchema.parse(JSON.parse(state)),
})

// The views a person saved and the last one they used in each table. Every query stays inside the one person of the
// one company.
export async function viewRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)
  const ofOwner = ({ tenantId, memberId }: ViewOwner) =>
    and(eq(views.tenantId, tenantId), eq(views.memberId, memberId))
  const lastOfOwner = ({ tenantId, memberId }: ViewOwner) =>
    and(eq(lastViews.tenantId, tenantId), eq(lastViews.memberId, memberId))
  // Part of every write that adds a row: one still in flight when its person's removal ends would outlive the cleanup.
  const isMember = ({ tenantId, memberId }: ViewOwner) =>
    rowExists(members, and(eq(members.tenantId, tenantId), eq(members.id, memberId)))

  return {
    // The ones of a table in the order they were saved, and the one used last there.
    list: async (owner: ViewOwner, table: string) => {
      const [saved, last] = await db.batch([
        db
          .select(columns)
          .from(views)
          .where(and(ofOwner(owner), eq(views.tableKey, table)))
          .orderBy(asc(views.createdAt), asc(views.id)),
        db
          .select({ view: lastViews.viewKey })
          .from(lastViews)
          .where(and(lastOfOwner(owner), eq(lastViews.tableKey, table))),
      ])

      return { items: saved.map(viewOf), last: last[0]?.view ?? null }
    },

    find: async (owner: ViewOwner, id: string) => {
      const row = await db
        .select({ ...columns, table: views.tableKey })
        .from(views)
        .where(and(ofOwner(owner), eq(views.id, id)))
        .get()
      if (!row) return undefined
      const { table, ...view } = row

      return { ...viewOf(view), table }
    },

    // The view a key of the company saved, whoever sent it: the hash of the request holds whose it is.
    savedWith: async (tenantId: string, idempotencyKey: string) => {
      const row = await db
        .select({ ...columns, bodyHash: views.bodyHash })
        .from(views)
        .where(and(eq(views.tenantId, tenantId), eq(views.idempotencyKey, idempotencyKey)))
        .get()
      if (!row) return undefined
      const { bodyHash, ...view } = row

      return { view: viewOf(view), bodyHash }
    },

    // A new view, only while the person has fewer than `cap` in the table (null, no limit): the insert counts them
    // itself, so two at the same time do not pass it. Undefined when it wrote nothing: the cap, the name, the key or a
    // person who left.
    create: async (
      owner: ViewOwner,
      {
        table,
        name,
        state,
        cap,
        at,
        request,
      }: {
        table: ViewTable
        name: string
        state: ViewState
        cap: number | null
        at: string
        request: { idempotencyKey: string; bodyHash: string }
      },
    ) => {
      const id = newId()
      const row = selectRow(views, {
        ...owner,
        ...request,
        id,
        tableKey: table,
        name,
        nameKey: nameKey(name),
        state: JSON.stringify(state),
        createdAt: at,
        updatedAt: at,
      })
      const fits =
        cap === null
          ? sql`1`
          : sql`(SELECT count(*) FROM ${views} WHERE ${ofOwner(owner)} AND ${eq(views.tableKey, table)}) < ${cap}`
      const written = await db
        .insert(views)
        .select(sql`${row} WHERE ${fits} AND ${isMember(owner)}`)
        .onConflictDoNothing()
        .returning({ id: views.id })

      return written.length > 0 ? { id, name, state } : undefined
    },

    // The name, the state or both, only while no other view of the person in the table holds the name. The view
    // as it is stored now, or undefined when it wrote nothing.
    update: async (
      owner: ViewOwner,
      {
        id,
        table,
        name,
        state,
        at,
      }: {
        id: string
        table: string
        name?: string | undefined
        state?: ViewState | undefined
        at: string
      },
    ) => {
      const free =
        name === undefined
          ? undefined
          : sql`NOT EXISTS (SELECT 1 FROM core_view o WHERE o.tenant_id = ${owner.tenantId} AND o.member_id = ${owner.memberId} AND o.table_key = ${table} AND o.name_key = ${nameKey(name)} AND o.id <> ${id})`
      const written = await db
        .update(views)
        .set({
          ...(name !== undefined && { name, nameKey: nameKey(name) }),
          ...(state && { state: JSON.stringify(state) }),
          updatedAt: at,
        })
        .where(and(ofOwner(owner), eq(views.id, id), free))
        .returning(columns)

      return written[0] && viewOf(written[0])
    },

    // The view and, when it is the one used last, that too. Says whether there was one.
    remove: async (owner: ViewOwner, id: string) => {
      const [removed] = await db.batch([
        db
          .delete(views)
          .where(and(ofOwner(owner), eq(views.id, id)))
          .returning({ id: views.id }),
        db.delete(lastViews).where(and(lastOfOwner(owner), eq(lastViews.viewKey, id))),
      ])

      return removed.length > 0
    },

    // Says whether it wrote: a person who left keeps nothing.
    use: async (
      owner: ViewOwner,
      { table, view, at }: { table: ViewTable; view: string; at: string },
    ) => {
      const row = selectRow(lastViews, {
        ...owner,
        tableKey: table,
        viewKey: view,
        createdAt: at,
        updatedAt: at,
      })
      const written = await db
        .insert(lastViews)
        .select(sql`${row} WHERE ${isMember(owner)}`)
        .onConflictDoUpdate({
          target: [lastViews.tenantId, lastViews.memberId, lastViews.tableKey],
          set: { viewKey: view, updatedAt: at },
        })
        .returning({ view: lastViews.viewKey })

      return written.length > 0
    },
  }
}
