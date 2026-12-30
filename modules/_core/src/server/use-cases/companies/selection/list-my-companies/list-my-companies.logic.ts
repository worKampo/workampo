import type { ListQuery } from '@workampo/protocol/list-query'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { type Role, strongestRole } from '#domain/companies/roles/strongest-role/strongest-role'
import { memberRepo } from '../../_repo/member.d1.repo'
import { memberAccessRepo } from '../../_repo/member-access.d1.repo'

type Membership = { tenantId: string; memberId: string; shardId: string }

export async function listMyCompanies(
  env: GlobalDbEnv,
  { userId, query }: { userId: string; query: ListQuery },
) {
  const { rows, total } = await memberRepo(env).listActiveCompanies(userId, query)
  const roles = await rolesOnRoots(env, rows)

  return {
    companies: rows.map((row) => ({
      name: row.name,
      slug: row.slug,
      altKey: row.altKey,
      // No role on the root: a company whose shard part is not complete (#161).
      role: roles.get(membershipKey(row)) ?? null,
    })),
    total,
  }
}

const membershipKey = ({ tenantId, memberId }: { tenantId: string; memberId: string }) =>
  `${tenantId}/${memberId}`

// My strongest role on the root unit of each company, read only in that company's own shard and only for
// my own memberships. A shard that cannot be read fails the whole list.
async function rolesOnRoots(env: GlobalDbEnv, memberships: readonly Membership[]) {
  const byShard = new Map<string, Membership[]>()
  for (const membership of memberships)
    byShard.set(membership.shardId, [...(byShard.get(membership.shardId) ?? []), membership])

  const rowsByShard = await Promise.all(
    [...byShard].map(async ([shardId, ofShard]) => {
      const rows = await (await memberAccessRepo(env, shardId)).rolesOnRoots(ofShard)
      const mine = new Set(ofShard.map(membershipKey))

      return rows.filter((row) => mine.has(membershipKey(row)))
    }),
  )

  const roleKeys = new Map<string, string[]>()
  for (const row of rowsByShard.flat()) {
    const key = membershipKey(row)
    roleKeys.set(key, [...(roleKeys.get(key) ?? []), row.roleKey])
  }
  const roles = new Map<string, Role>()
  for (const [key, keys] of roleKeys) {
    const role = strongestRole(keys)
    if (role) roles.set(key, role)
  }

  return roles
}
