import type { ListQuery } from '@workampo/protocol/list-query'
import { foldedColumn, foldedText } from '@workampo/server/db/d1-fold-sql'
import { listOrderBy, listSearch } from '@workampo/server/db/d1-list-sql'
import { and, count, eq, inArray, isNotNull, ne, type SQL, sql } from 'drizzle-orm'
import { unionAll } from 'drizzle-orm/sqlite-core'
import {
  MEMBER_ROLES,
  MEMBER_STATES,
  type MemberState,
  NO_ROLE,
} from '#domain/companies/members-list'
import { assignments, members, units } from '#server/db/schema/shard.d1'
import { invitationAccesses, invitations } from '#server/db/schema/shard-invitations.d1'
import { shardClient } from '../../../_shared/_repo/shard.d1.repo'

// One bound value whatever how many: D1 takes at most 100 per query.
const listOf = (values: readonly string[]) => sql`json_each(${JSON.stringify(values)})`

// Whether `path` is one of these paths or inside one of them.
const insideAny = (path: SQL | typeof units.path, paths: readonly string[]) =>
  sql`EXISTS (SELECT 1 FROM ${listOf(paths)} AS top WHERE substr(${path}, 1, length(top.value)) = top.value)`

const NONE = sql<string | null>`NULL`

export async function membersListRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  return {
    // The people of the company and those with an open invitation, who have an access on an active unit of these
    // branches (an invitation's, the one they will have), each with the strongest of those accesses and how many they
    // have. Of the accesses outside the branches, only whether there is any, on or off (#414: that person is not
    // removed from here). `everyone` adds who has none.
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
      // `id` is the user's for a member and the invitation's for who is invited; `holder_id`, whose accesses are theirs.
      const people = db.$with('people').as(
        unionAll(
          db
            .select({
              id: sql<string>`${members.userId}`.as('person_id'),
              holderId: sql<string>`${members.id}`.as('person_holder_id'),
              name: sql<string | null>`${members.name}`.as('person_name'),
              email: sql<string>`${members.email}`.as('person_email'),
              avatarKey: sql<string | null>`${members.avatarKey}`.as('person_avatar_key'),
              state: sql<MemberState>`${members.status}`.as('person_state'),
              altKey: NONE.as('person_alt_key'),
              expiresAt: NONE.as('person_expires_at'),
              invitedBy: NONE.as('person_invited_by'),
            })
            .from(members)
            .where(and(eq(members.tenantId, tenantId), ne(members.status, 'leaving'))),
          db
            .select({
              id: sql<string>`${invitations.id}`,
              holderId: sql<string>`${invitations.id}`,
              name: NONE,
              email: sql<string>`${invitations.email}`,
              avatarKey: NONE,
              state: sql<MemberState>`'invited'`,
              altKey: sql<string | null>`${invitations.altKey}`,
              expiresAt: sql<string | null>`${invitations.expiresAt}`,
              invitedBy: sql<string | null>`${invitations.invitedByUserId}`,
            })
            .from(invitations)
            .where(and(eq(invitations.tenantId, tenantId), eq(invitations.status, 'pending'))),
        ),
      )
      const given = db.$with('given').as(
        unionAll(
          db
            .select({
              holderId: sql<string>`${assignments.memberId}`.as('given_to'),
              roleKey: sql<string>`${assignments.roleKey}`.as('given_role'),
              unitId: sql<string>`${assignments.unitId}`.as('given_unit_id'),
            })
            .from(assignments)
            .where(eq(assignments.tenantId, tenantId)),
          db
            .select({
              holderId: sql<string>`${invitationAccesses.invitationId}`,
              roleKey: sql<string>`${invitationAccesses.roleKey}`,
              unitId: sql<string>`${invitationAccesses.unitId}`,
            })
            .from(invitationAccesses)
            .where(eq(invitationAccesses.tenantId, tenantId)),
        ),
      )
      const rank = sql`CASE ${given.roleKey} ${sql.join(
        MEMBER_ROLES.map((role, index) => sql.raw(`WHEN '${role}' THEN ${index}`)),
        sql` `,
      )} END`
      const depth = sql`length(${units.path}) - length(replace(${units.path}, '/', ''))`
      const seen = db.$with('seen').as(
        db
          .select({
            holderId: sql<string>`${given.holderId}`.as('holder_id'),
            roleKey: sql<string>`${given.roleKey}`.as('held_role'),
            unitId: sql<string>`${units.id}`.as('held_unit_id'),
            unitName: sql<string | null>`${units.name}`.as('held_unit_name'),
            unitPath: sql<string>`${units.path}`.as('held_unit_path'),
            place:
              sql<number>`row_number() OVER (PARTITION BY ${given.holderId} ORDER BY ${rank}, ${depth}, ${units.name}, ${units.id})`.as(
                'place',
              ),
            held: sql<number>`count(*) OVER (PARTITION BY ${given.holderId})`.as('held'),
          })
          .from(given)
          .innerJoin(units, and(eq(units.id, given.unitId), eq(units.tenantId, tenantId)))
          .where(and(eq(units.isActive, true), insideAny(units.path, branches))),
      )
      const role = sql<string>`coalesce(${seen.roleKey}, ${sql.raw(`'${NO_ROLE}'`)})`
      const top = and(eq(seen.holderId, people.holderId), eq(seen.place, 1))
      const visible = everyone ? undefined : isNotNull(seen.holderId)
      const { role: roles = [], state: states = [], unit: unitIds = [] } = query.filters
      // Not tied to each person: read once for the whole list, not all the accesses again per person.
      const inUnits = sql`${people.holderId} IN (SELECT theirs.holder_id FROM core_units AS asked JOIN seen AS theirs
        ON substr(theirs.held_unit_path, 1, length(asked.path)) = asked.path
        WHERE asked.tenant_id = ${tenantId} AND asked.id IN (SELECT value FROM ${listOf(unitIds)})
        AND ${insideAny(sql`asked.path`, branches)})`
      const asked = and(
        visible,
        roles.length > 0 ? inArray(role, roles) : undefined,
        states.length > 0 ? inArray(sql`${people.state}`, states) : undefined,
        unitIds.length > 0 ? inUnits : undefined,
        listSearch(
          foldedColumn(sql`coalesce(${people.name}, '') || ' ' || ${people.email}`),
          foldedText(query.q),
        ),
      )
      // Who invited, only when the caller sees that person: null when they do not, or when they left.
      const inviterName = sql<
        string | null
      >`(SELECT coalesce(nullif(m.name, ''), m.email) FROM core_members m WHERE m.tenant_id = ${tenantId} AND m.user_id = ${people.invitedBy}
        AND m.status <> 'leaving' AND ${everyone ? sql`1` : sql`m.id IN (SELECT holder_id FROM seen)`})`
      const hasOutside = everyone
        ? sql<number>`0`
        : sql<number>`EXISTS (SELECT 1 FROM core_assignments a JOIN core_units u ON u.id = a.unit_id AND u.tenant_id = a.tenant_id
        WHERE a.tenant_id = ${tenantId} AND a.member_id = ${people.holderId} AND NOT ${insideAny(sql`u.path`, branches)})`
      const withSeen = () => db.with(people, given, seen)
      const [rows, [counted], byRole, byState] = await db.batch([
        withSeen()
          .select({
            id: people.id,
            state: people.state,
            name: people.name,
            email: people.email,
            avatarKey: people.avatarKey,
            altKey: people.altKey,
            expiresAt: people.expiresAt,
            invitedBy: people.invitedBy,
            inviterName: inviterName.as('inviter_name'),
            roleKey: seen.roleKey,
            unitId: seen.unitId,
            unitName: seen.unitName,
            held: seen.held,
            hasOutside: hasOutside.as('has_outside'),
          })
          .from(people)
          .leftJoin(seen, top)
          .where(asked)
          .orderBy(
            ...listOrderBy(query.sort, {
              columns: {
                name: {
                  column: foldedColumn(sql`coalesce(nullif(${people.name}, ''), ${people.email})`),
                },
                role: { column: sql`${seen.roleKey}`, states: MEMBER_ROLES },
                state: { column: sql`${people.state}`, states: MEMBER_STATES },
              },
              id: sql`${people.holderId}`,
            }),
          )
          .limit(query.pageSize)
          .offset((query.page - 1) * query.pageSize),
        withSeen().select({ total: count() }).from(people).leftJoin(seen, top).where(asked),
        withSeen()
          .select({ value: role.as('role'), count: count().as('people') })
          .from(people)
          .leftJoin(seen, top)
          .where(visible)
          .groupBy(role),
        withSeen()
          .select({ value: people.state, count: count().as('people') })
          .from(people)
          .leftJoin(seen, top)
          .where(visible)
          .groupBy(sql`${people.state}`),
      ])

      return { rows, total: counted?.total ?? 0, byRole, byState }
    },
  }
}
