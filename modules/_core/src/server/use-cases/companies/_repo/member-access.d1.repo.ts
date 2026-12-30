import { and, asc, eq, inArray, type SQL, sql } from 'drizzle-orm'
import { memberAccesses, members, units } from '#server/db/schema/shard.d1'
import { shardClient } from '../../_shared/_repo/shard.d1.repo'
import { UNIT } from './units/unit-tree.d1.repo'

// D1 binds at most 100 parameters per query and each membership takes two.
const MEMBERSHIPS_PER_QUERY = 45
// Each unit or member id takes one, beside the company id.
const IDS_PER_QUERY = 90

// An access with its unit's path and the person who holds it, as the member copy in the shard has them.
const HOLDER = {
  memberId: memberAccesses.memberId,
  userId: members.userId,
  roleKey: memberAccesses.roleKey,
  unitId: memberAccesses.unitId,
  unitPath: units.path,
  status: members.status,
  name: members.name,
  email: members.email,
  altKey: members.altKey,
  avatarKey: members.avatarKey,
}

// The units at `path` and inside its branch.
const inBranchOf = (path: string) => sql`substr(${units.path}, 1, length(${path})) = ${path}`

export async function memberAccessRepo(env: { DB_GLOBAL: D1Database }, shardId: string) {
  const db = await shardClient(env, shardId)

  // Every access of the company whose unit passes `where`, with its unit and its member; the joins
  // stay inside the company.
  const holders = (tenantId: string, where: SQL) =>
    db
      .select(HOLDER)
      .from(memberAccesses)
      .innerJoin(units, and(eq(units.id, memberAccesses.unitId), eq(units.tenantId, tenantId)))
      .innerJoin(
        members,
        and(eq(members.id, memberAccesses.memberId), eq(members.tenantId, tenantId)),
      )
      .where(and(eq(memberAccesses.tenantId, tenantId), where))

  // The accesses whose `column` is one of `ids`, as many ids per query as D1 takes; none asks nothing.
  const holdersOf = async (
    tenantId: string,
    {
      column,
      ids,
    }: {
      column: typeof memberAccesses.unitId | typeof memberAccesses.memberId
      ids: readonly string[]
    },
  ) => {
    const chunks: string[][] = []
    for (let i = 0; i < ids.length; i += IDS_PER_QUERY) chunks.push(ids.slice(i, i + IDS_PER_QUERY))
    const rows = await Promise.all(
      chunks.map((chunk) => holders(tenantId, inArray(column, chunk)).all()),
    )

    return rows.flat()
  }

  return {
    // The member's accesses in the company, each with its unit's path and state, in one query.
    ofMember: ({ tenantId, memberId }: { tenantId: string; memberId: string }) =>
      db
        .select({
          roleKey: memberAccesses.roleKey,
          unitId: memberAccesses.unitId,
          unitPath: units.path,
          unitIsActive: units.isActive,
        })
        .from(memberAccesses)
        .innerJoin(units, and(eq(units.id, memberAccesses.unitId), eq(units.tenantId, tenantId)))
        .where(and(eq(memberAccesses.tenantId, tenantId), eq(memberAccesses.memberId, memberId)))
        .all(),

    // Every access on these units (a unit and its ancestors), with who holds it.
    onUnits: ({ tenantId, unitIds }: { tenantId: string; unitIds: readonly string[] }) =>
      holdersOf(tenantId, { column: memberAccesses.unitId, ids: unitIds }),

    // Every access of these members, with who holds it.
    ofMembers: ({ tenantId, memberIds }: { tenantId: string; memberIds: readonly string[] }) =>
      holdersOf(tenantId, { column: memberAccesses.memberId, ids: memberIds }),

    // Every access on the unit at `path` and inside its branch, with who holds it; the root's path
    // gives the whole company.
    inBranch: ({ tenantId, path }: { tenantId: string; path: string }) =>
      holders(tenantId, inBranchOf(path)).all(),

    // The company's whole tree, root first by path, and every access in it with who holds it, in one batch.
    // The root's path is the company's id followed by the separator.
    tree: async ({ tenantId, rootPath }: { tenantId: string; rootPath: string }) => {
      const [tree, held] = await db.batch([
        db.select(UNIT).from(units).where(eq(units.tenantId, tenantId)).orderBy(asc(units.path)),
        holders(tenantId, inBranchOf(rootPath)),
      ])

      return { units: tree, holders: held }
    },

    // At most one row: one access per person and unit (#591).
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
        .select({ roleKey: memberAccesses.roleKey })
        .from(memberAccesses)
        .where(
          and(
            eq(memberAccesses.tenantId, tenantId),
            eq(memberAccesses.memberId, memberId),
            eq(memberAccesses.unitId, unitId),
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
              tenantId: memberAccesses.tenantId,
              memberId: memberAccesses.memberId,
              roleKey: memberAccesses.roleKey,
            })
            .from(memberAccesses)
            .where(
              and(
                inArray(
                  memberAccesses.tenantId,
                  chunk.map(({ tenantId }) => tenantId),
                ),
                inArray(
                  memberAccesses.memberId,
                  chunk.map(({ memberId }) => memberId),
                ),
                eq(memberAccesses.unitId, memberAccesses.tenantId),
              ),
            )
            .all(),
        ),
      )

      return rows.flat()
    },
  }
}
