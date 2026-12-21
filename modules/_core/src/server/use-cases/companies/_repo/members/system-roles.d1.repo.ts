import { globalDb } from '@workampo/server/db/d1-global-db'
import type { SystemRoles } from '#domain/companies/permissions/can'
import { rolePermissions } from '#server/db/schema/global-roles.d1'

// shortcut: the system roles change only by migration, which lands before the code that reads them; kept per
// DB_GLOBAL binding, once per Worker instance (decision 5 of #74). A role changed at runtime would need this memo
// dropped.
const memo = new WeakMap<D1Database, SystemRoles>()

// The actions each system role grants, as DB_GLOBAL stores them: only roles with rows are there (the owner holds
// everything by a rule in code; the member and the viewer grant nothing). Only a read that ended is kept, never the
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
    .select({ roleKey: rolePermissions.roleKey, actionKey: rolePermissions.actionKey })
    .from(rolePermissions)
    .all()
  const roles = new Map<string, string[]>()
  for (const { roleKey, actionKey } of rows)
    roles.set(roleKey, [...(roles.get(roleKey) ?? []), actionKey])

  return roles
}
