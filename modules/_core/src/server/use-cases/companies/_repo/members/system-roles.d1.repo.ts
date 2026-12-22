import { globalDb } from '@workampo/server/db/d1-global-db'
import { eq, ne } from 'drizzle-orm'
import type { SystemRoles } from '#domain/companies/permissions/can/can'
import { rolePermissions, roles as systemRoleRows } from '#server/db/schema/global-roles.d1'

// shortcut: the system roles change only by migration, which lands before the code that reads them; kept per
// DB_GLOBAL binding, once per Worker instance (decision 5 of #74). A role changed at runtime would need this memo
// dropped.
const memo = new WeakMap<D1Database, SystemRoles>()

// The actions each system role grants, as DB_GLOBAL stores them: every role of core_roles but the owner, who holds
// everything by a rule in code; a role with no permission rows, as the member and the viewer, grants nothing but is
// still a system role, which an administrator may give (#593). Only a read that ended is kept, never the
// pending promise: a promise of a request the runtime cancelled never settles, and every later request would wait
// on it. Two first requests at once each read.
export async function systemRoles(env: { DB_GLOBAL: D1Database }): Promise<SystemRoles> {
  const kept = memo.get(env.DB_GLOBAL)
  if (kept) return kept
  const roles = await readSystemRoles(env)
  memo.set(env.DB_GLOBAL, roles)

  return roles
}

async function readSystemRoles(env: { DB_GLOBAL: D1Database }): Promise<SystemRoles> {
  const rows = await globalDb(env)
    .select({ roleKey: systemRoleRows.key, actionKey: rolePermissions.actionKey })
    .from(systemRoleRows)
    .leftJoin(rolePermissions, eq(rolePermissions.roleKey, systemRoleRows.key))
    .where(ne(systemRoleRows.key, 'owner'))
    .all()
  const roles = new Map<string, string[]>()
  for (const { roleKey, actionKey } of rows) {
    const actions = roles.get(roleKey) ?? []
    roles.set(roleKey, actionKey === null ? actions : [...actions, actionKey])
  }

  return roles
}
