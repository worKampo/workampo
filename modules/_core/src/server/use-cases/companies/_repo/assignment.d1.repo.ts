import { and, eq, inArray, type SQL, sql } from 'drizzle-orm'
import { assignments, members, units } from '#server/db/schema/shard.d1'
import { shardClient } from '../../_shared/_repo/shard.d1.repo'

// D1 binds at most 100 parameters per query and each membership takes two.
const MEMBERSHIPS_PER_QUERY = 45
// Each unit id takes one, beside the company id.
const UNITS_PER_QUERY = 90

// An assignment with its unit's path and the person who holds it, as the member copy in the shard has them.
const HOLDER = {
  memberId: assignments.memberId,
  roleKey: assignments.roleKey,
  unitId: assignments.unitId,
  unitPath: units.path,
  status: members.status,
  name: members.name,
  email: members.email,
  altKey: members.altKey,
  avatarKey: members.avatarKey,
}

export async function assignmentRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  // Every assignment of the company whose unit passes `where`, with its unit and its member; the joins
  // stay inside the company.
  const holders = (tenantId: string, where: SQL) =>
    db
      .select(HOLDER)
      .from(assignments)
      .innerJoin(units, and(eq(units.id, assignments.unitId), eq(units.tenantId, tenantId)))
      .innerJoin(members, and(eq(members.id, assignments.memberId), eq(members.tenantId, tenantId)))
      .where(and(eq(assignments.tenantId, tenantId), where))
      .all()

  return {
    // The member's assignments in the company, each with its unit's path and state, in one query.
    ofMember: ({ tenantId, memberId }: { tenantId: string; memberId: string }) =>
      db
        .select({
          roleKey: assignments.roleKey,
          unitId: assignments.unitId,
          unitPath: units.path,
          unitIsActive: units.isActive,
        })
        .from(assignments)
        .innerJoin(units, and(eq(units.id, assignments.unitId), eq(units.tenantId, tenantId)))
        .where(and(eq(assignments.tenantId, tenantId), eq(assignments.memberId, memberId)))
        .all(),

    // At most one row: whether the member has an assignment on a unit that is on, in one indexed query.
    onActiveUnit: ({ tenantId, memberId }: { tenantId: string; memberId: string }) =>
      db
        .select({ unitIsActive: units.isActive })
        .from(assignments)
        .innerJoin(
          units,
          and(
            eq(units.id, assignments.unitId),
            eq(units.tenantId, tenantId),
            eq(units.isActive, true),
          ),
        )
        .where(and(eq(assignments.tenantId, tenantId), eq(assignments.memberId, memberId)))
        .limit(1)
        .all(),

    // Every assignment on these units (a unit and its ancestors), with who holds it.
    onUnits: async ({ tenantId, unitIds }: { tenantId: string; unitIds: readonly string[] }) => {
      const chunks: string[][] = []
      for (let i = 0; i < unitIds.length; i += UNITS_PER_QUERY)
        chunks.push(unitIds.slice(i, i + UNITS_PER_QUERY))
      const rows = await Promise.all(
        chunks.map((chunk) => holders(tenantId, inArray(assignments.unitId, chunk))),
      )

      return rows.flat()
    },

    // Every assignment on the unit at `path` and inside its branch, with who holds it; the root's path
    // gives the whole company.
    inBranch: ({ tenantId, path }: { tenantId: string; path: string }) =>
      holders(tenantId, sql`substr(${units.path}, 1, length(${path})) = ${path}`),

    // At most four rows: the unique index allows one per role on a unit.
    rolesOnUnit: ({
      tenantId,
      memberId,
      unitId,
    }: {
      tenantId: string
      memberId: string
      unitId: string
    }) =>
      db
        .select({ roleKey: assignments.roleKey })
        .from(assignments)
        .where(
          and(
            eq(assignments.tenantId, tenantId),
            eq(assignments.memberId, memberId),
            eq(assignments.unitId, unitId),
          ),
        )
        .all(),

    // The role keys of each membership on its company's root unit, whose id is the company's id. A member
    // id belongs to one company, and each row comes back with its own pair, so no row crosses companies.
    rolesOnRoots: async (memberships: readonly { tenantId: string; memberId: string }[]) => {
      const chunks: (typeof memberships)[] = []
      for (let i = 0; i < memberships.length; i += MEMBERSHIPS_PER_QUERY)
        chunks.push(memberships.slice(i, i + MEMBERSHIPS_PER_QUERY))
      const rows = await Promise.all(
        chunks.map((chunk) =>
          db
            .select({
              tenantId: assignments.tenantId,
              memberId: assignments.memberId,
              roleKey: assignments.roleKey,
            })
            .from(assignments)
            .where(
              and(
                inArray(
                  assignments.tenantId,
                  chunk.map(({ tenantId }) => tenantId),
                ),
                inArray(
                  assignments.memberId,
                  chunk.map(({ memberId }) => memberId),
                ),
                eq(assignments.unitId, assignments.tenantId),
              ),
            )
            .all(),
        ),
      )

      return rows.flat()
    },
  }
}
