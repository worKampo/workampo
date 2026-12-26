import type { ListQuery } from '@workampo/protocol/list-query'
import { foldedColumn, foldedText } from '@workampo/server/db/d1-fold-sql'
import { listOrderBy, listSearch } from '@workampo/server/db/d1-list-sql'
import { and, count, eq, inArray, isNotNull, ne, type SQL, sql } from 'drizzle-orm'
import { MEMBER_ROLES, NO_ROLE } from '#domain/companies/members-list'
import { assignments, members, units } from '#server/db/schema/shard.d1'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

// One bound value whatever how many: D1 takes at most 100 per query.
const listOf = (values: readonly string[]) => sql`json_each(${JSON.stringify(values)})`

// Whether `path` is one of these paths or inside one of them.
const insideAny = (path: SQL | typeof units.path, paths: readonly string[]) =>
  sql`EXISTS (SELECT 1 FROM ${listOf(paths)} AS top WHERE substr(${path}, 1, length(top.value)) = top.value)`

const RANK = sql`CASE ${assignments.roleKey} ${sql.join(
  MEMBER_ROLES.map((role, index) => sql.raw(`WHEN '${role}' THEN ${index}`)),
  sql` `,
)} END`
const DEPTH = sql`length(${units.path}) - length(replace(${units.path}, '/', ''))`

export async function membersListRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // The people with an access on an active unit of these branches, each with the strongest of those accesses and how
    // many they have; nothing of an access outside the branches is read. `everyone` adds who has none.
    page: async ({
      tenantId,
      branches,
      everyone,
      query,
    }: {
      tenantId: string
      branches: readonly string[]
      everyone: boolean
      query: ListQuery
    }) => {
      const seen = db.$with('seen').as(
        db
          .select({
            holderId: sql<string>`${assignments.memberId}`.as('holder_id'),
            roleKey: sql<string>`${assignments.roleKey}`.as('held_role'),
            unitId: sql<string>`${units.id}`.as('held_unit_id'),
            unitName: sql<string | null>`${units.name}`.as('held_unit_name'),
            unitPath: sql<string>`${units.path}`.as('held_unit_path'),
            place:
              sql<number>`row_number() OVER (PARTITION BY ${assignments.memberId} ORDER BY ${RANK}, ${DEPTH}, ${units.name}, ${units.id})`.as(
                'place',
              ),
            held: sql<number>`count(*) OVER (PARTITION BY ${assignments.memberId})`.as('held'),
          })
          .from(assignments)
          .innerJoin(units, and(eq(units.id, assignments.unitId), eq(units.tenantId, tenantId)))
          .where(
            and(
              eq(assignments.tenantId, tenantId),
              eq(units.isActive, true),
              insideAny(units.path, branches),
            ),
          ),
      )
      const role = sql<string>`coalesce(${seen.roleKey}, ${sql.raw(`'${NO_ROLE}'`)})`
      const top = and(eq(seen.holderId, members.id), eq(seen.place, 1))
      const visible = and(
        eq(members.tenantId, tenantId),
        ne(members.status, 'leaving'),
        everyone ? undefined : isNotNull(seen.holderId),
      )
      const { role: roles = [], unit: unitIds = [] } = query.filters
      // Not tied to each person: read once for the whole list, not all the accesses again per person.
      const inUnits = sql`${members.id} IN (SELECT theirs.holder_id FROM core_units AS asked JOIN seen AS theirs
        ON substr(theirs.held_unit_path, 1, length(asked.path)) = asked.path
        WHERE asked.tenant_id = ${tenantId} AND asked.id IN (SELECT value FROM ${listOf(unitIds)})
        AND ${insideAny(sql`asked.path`, branches)})`
      const asked = and(
        visible,
        roles.length > 0 ? inArray(role, roles) : undefined,
        unitIds.length > 0 ? inUnits : undefined,
        listSearch(
          foldedColumn(sql`coalesce(${members.name}, '') || ' ' || ${members.email}`),
          foldedText(query.q),
        ),
      )
      const [rows, [counted], byRole] = await db.batch([
        db
          .with(seen)
          .select({
            userId: members.userId,
            name: members.name,
            email: members.email,
            avatarKey: members.avatarKey,
            roleKey: seen.roleKey,
            unitId: seen.unitId,
            unitName: seen.unitName,
            held: seen.held,
          })
          .from(members)
          .leftJoin(seen, top)
          .where(asked)
          .orderBy(
            ...listOrderBy(query.sort, {
              columns: {
                name: {
                  column: foldedColumn(
                    sql`coalesce(nullif(${members.name}, ''), ${members.email})`,
                  ),
                },
                role: { column: sql`${seen.roleKey}`, states: MEMBER_ROLES },
              },
              id: members.id,
            }),
          )
          .limit(query.pageSize)
          .offset((query.page - 1) * query.pageSize),
        db.with(seen).select({ total: count() }).from(members).leftJoin(seen, top).where(asked),
        db
          .with(seen)
          .select({ value: role.as('role'), count: count().as('people') })
          .from(members)
          .leftJoin(seen, top)
          .where(visible)
          .groupBy(role),
      ])

      return { rows, total: counted?.total ?? 0, byRole }
    },
  }
}
