import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { coreModule } from '../../../module'
import { migrationQueries, replay } from './migrations.test-support'

// Ticket #74, E1: the core's actions declared in module.ts and the permissions of the system roles stored in
// DB_GLOBAL after the migrations go hand in hand. The matrix below is decision 1 (with the history at company level, #595), written out here: the
// administrator's six actions, nothing for the member and the viewer, and no row for the owner, who holds
// every action by a rule in code.

const CORE_ACTIONS = {
  'core.members.view': 'unit-and-inside',
  'core.members.invite': 'unit-and-inside',
  'core.members.remove': 'unit-and-inside',
  'core.units.manage': 'inside-only',
  'core.company.edit': 'company',
  'core.history.view': 'company',
  'core.company.transfer': 'company',
  'core.company.delete': 'company',
}

const ROWS = [
  'admin core.company.edit',
  'admin core.history.view',
  'admin core.members.invite',
  'admin core.members.remove',
  'admin core.members.view',
  'admin core.units.manage',
]

const SYSTEM_ROLES = ['admin', 'member', 'owner', 'viewer']
const AT = '2026-12-21T00:00:00.000Z'

type Declared = { key: string; scope: string }

// The actions module.ts declares, as plain data: `{ [key]: { key, scope } }`.
function declaredActions(): Declared[] {
  const actions: unknown = 'actions' in coreModule ? coreModule.actions : undefined
  if (typeof actions !== 'object' || actions === null) return []

  return Object.entries(actions).map(([name, action]: [string, unknown]) => {
    const key =
      typeof action === 'object' && action !== null && 'key' in action ? action.key : undefined
    const scope =
      typeof action === 'object' && action !== null && 'scope' in action ? action.scope : undefined
    expect(key).toBe(name)
    return { key: String(key), scope: String(scope) }
  })
}

async function storedRows() {
  const { results } = await env.DB_GLOBAL.prepare(
    'SELECT role_key, action_key FROM core_role_permission ORDER BY role_key, action_key',
  ).all<{ role_key: string; action_key: string }>()

  return results
}

describe('the core actions and the system roles’ permissions', () => {
  it('@id:companies-74-1 module.ts declares the eight core actions of decision 1, each with its scope', () => {
    const declared = Object.fromEntries(declaredActions().map(({ key, scope }) => [key, scope]))

    expect(declared).toEqual(CORE_ACTIONS)
  })

  it('@id:companies-74-1 the four system roles exist after the migrations', async () => {
    const { results } = await env.DB_GLOBAL.prepare('SELECT key FROM core_role ORDER BY key').all<{
      key: string
    }>()

    expect(results.map((row) => row.key)).toEqual(SYSTEM_ROLES)
  })

  it('@id:companies-74-1 the stored permissions are the approved matrix, row for row', async () => {
    const rows = await storedRows()

    expect(rows.map((row) => `${row.role_key} ${row.action_key}`)).toEqual(ROWS)
  })

  it('@id:companies-74-1 every stored permission names a declared core action, with the core prefix', async () => {
    const declared = new Set(declaredActions().map((action) => action.key))
    const rows = await storedRows()

    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      expect(row.action_key.startsWith('core.')).toBe(true)
      expect(declared.has(row.action_key)).toBe(true)
      expect(SYSTEM_ROLES).toContain(row.role_key)
    }
  })

  it('@id:companies-74-1 every declared action is held by some system role, the owner’s rule counted', async () => {
    const declared = declaredActions()
    const held = new Set((await storedRows()).map((row) => row.action_key))
    // The owner holds every action by rule; what only the owner holds is a company action.
    const ownerOnly = declared.filter((action) => !held.has(action.key))

    expect(declared.length).toBe(8)
    expect(ownerOnly.map((action) => action.key).sort()).toEqual([
      'core.company.delete',
      'core.company.transfer',
    ])
    for (const action of ownerOnly) expect(action.scope).toBe('company')
  })

  it('@id:companies-74-1 a permission without the core prefix, or of a role that does not exist, is refused', async () => {
    const insert = (roleKey: string, actionKey: string) =>
      env.DB_GLOBAL.prepare(
        'INSERT INTO core_role_permission (role_key, action_key, created_at) VALUES (?, ?, ?)',
      )
        .bind(roleKey, actionKey, AT)
        .run()

    // The table is there and takes a valid row, so the refusals below are its checks.
    await insert('viewer', 'core.history.view')
    await env.DB_GLOBAL.prepare("DELETE FROM core_role_permission WHERE role_key = 'viewer'").run()

    await expect(insert('admin', 'units.manage.x')).rejects.toThrow()
    await expect(insert('admin', 'ganado.animals.edit')).rejects.toThrow()
    await expect(insert('admin', 'CORE.members.view')).rejects.toThrow()
    await expect(insert('auditor', 'core.history.view')).rejects.toThrow()
    await expect(insert('admin', 'core.members.view')).rejects.toThrow()
  })

  it('@id:companies-74-1 the data migrations of the roles replay without a second copy of any row', async () => {
    const roles = async () =>
      (
        await env.DB_GLOBAL.prepare('SELECT key FROM core_role ORDER BY key').all<{
          key: string
        }>()
      ).results
    const before = { roles: await roles(), rows: await storedRows() }

    // The migrations name the tables as they were then; later ones renamed them (ticket #655).
    for (const name of [/_insert_roles\.sql$/, /_insert_role_permissions\.sql$/])
      await replay(
        'global',
        migrationQueries('global', name).map((query) =>
          query
            .replaceAll('core_role_permissions', 'core_role_permission')
            .replaceAll('core_roles', 'core_role'),
        ),
      )

    expect({ roles: await roles(), rows: await storedRows() }).toEqual(before)
  })
})
