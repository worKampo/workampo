import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { addMember as addToCompany, assign } from '../../copies/_shared/copy-rows.test-support'
import { readMemberPermissions } from '../../member-permissions'
import { deactivateApi } from '../../units/deactivate-unit/deactivate-unit.test-support'
import { addMember, ownCompany, rootOf, seedNorthwind } from '../../units/units.test-support'
import { memberPermissionsRepo } from './member-permissions.d1.repo'
import { systemRoles } from './system-roles.d1.repo'

// Ticket #591: the single read point of a member's permissions, what `can()` of #74 receives. One batch in the
// shard reads the member of a user in the company, with the role, the unit path and the unit state of each of
// their accesses; the system roles come from DB_GLOBAL once per binding (once per Worker instance). A person's
// accesses are never kept between calls.

// DB_GLOBAL behind a binding of its own that counts the statements prepared on it, and fails them while
// `failing` is set: a fresh binding is a fresh Worker instance for the system roles' memo.
function countedGlobal() {
  const state = { prepared: 0, failing: false }
  const db = new Proxy(env.DB_GLOBAL, {
    get(target, prop) {
      if (prop === 'prepare')
        return (query: string) => {
          state.prepared++
          if (state.failing) throw new Error('DB_GLOBAL unavailable')
          return target.prepare(query)
        }
      const value = Reflect.get(target, prop, target)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })

  return { state, dbs: { ...env, DB_GLOBAL: db } }
}

const SHARD = 'shard-1'

const ADMIN_ACTIONS = [
  'core.company.edit',
  'core.history.view',
  'core.members.invite',
  'core.members.remove',
  'core.members.view',
  'core.units.manage',
]

const unit = (path: string, isActive = true) => ({ kind: 'unit', path, isActive })

const byPath = <T extends { reach: { path: string } }>(rows: readonly T[]) =>
  [...rows].sort((a, b) => a.reach.path.localeCompare(b.reach.path))

async function northwind() {
  const { owner, company } = await ownCompany('Northwind Logistics')
  const tree = await seedNorthwind(company)
  const bea = await addMember(company, {
    name: 'Bea',
    roles: [
      { role: 'admin', unitId: tree.sedeNorte.id },
      { role: 'member', unitId: tree.almacenSur.id },
    ],
  })

  return { owner, company, tree, bea }
}

describe('readMemberPermissions', () => {
  it('gives a member’s id, status and accesses, each with its role, unit path and state, and the system roles', async () => {
    const { company, tree, bea } = await northwind()

    const read = await readMemberPermissions(env, {
      tenantId: company.id,
      shardId: SHARD,
      userId: bea.userId,
    })

    expect(read?.memberId).toBe(bea.memberId)
    expect(read?.permissions.status).toBe('active')
    expect(byPath(read?.permissions.assignments ?? [])).toEqual(
      byPath([
        { roleKey: 'admin', reach: unit(tree.sedeNorte.path) },
        { roleKey: 'member', reach: unit(tree.almacenSur.path) },
      ]),
    )
    expect([...(read?.permissions.roles.get('admin') ?? [])].sort()).toEqual(ADMIN_ACTIONS)
  })

  it('the system roles: the administrator’s six actions, nothing for the member and the viewer, no entry for the owner', async () => {
    const { company, bea } = await northwind()

    const read = await readMemberPermissions(env, {
      tenantId: company.id,
      shardId: SHARD,
      userId: bea.userId,
    })
    const roles = read?.permissions.roles

    expect([...(roles?.keys() ?? [])].sort()).toEqual(['admin', 'member', 'viewer'])
    expect(roles?.get('member')).toEqual([])
    expect(roles?.get('viewer')).toEqual([])
    expect(roles?.has('owner')).toBe(false)
  })

  it('gives the owner their access on the root', async () => {
    const { owner, company } = await northwind()

    const read = await readMemberPermissions(env, {
      tenantId: company.id,
      shardId: SHARD,
      userId: owner.userId,
    })

    expect(read?.permissions.status).toBe('active')
    expect(read?.permissions.assignments).toEqual([
      { roleKey: 'owner', reach: unit(rootOf(company).path) },
    ])
  })

  it('a member with no access reads active with no assignments', async () => {
    const { company } = await northwind()
    const luis = await addMember(company, { name: 'Luis', roles: [] })

    const read = await readMemberPermissions(env, {
      tenantId: company.id,
      shardId: SHARD,
      userId: luis.userId,
    })

    expect(read).toEqual({
      memberId: luis.memberId,
      permissions: expect.objectContaining({ status: 'active', assignments: [] }),
    })
  })

  it('undefined for a person of another company and for a user with no member', async () => {
    const { company } = await northwind()
    const other = await northwind()

    // The read point answers: undefined is its answer, not a failed load.
    expect(
      await readMemberPermissions(env, {
        tenantId: company.id,
        shardId: SHARD,
        userId: other.bea.userId,
      }),
    ).toBeUndefined()
    expect(
      await readMemberPermissions(env, {
        tenantId: company.id,
        shardId: SHARD,
        userId: crypto.randomUUID(),
      }),
    ).toBeUndefined()
    expect(
      await readMemberPermissions(env, {
        tenantId: other.company.id,
        shardId: SHARD,
        userId: other.bea.userId,
      }),
    ).toBeDefined()
  })

  it('no access of the same person in another company leaks into this one', async () => {
    const { company, tree, bea } = await northwind()
    const other = await northwind()
    const elsewhere = await addToCompany(other.company.id, bea.userId)
    await assign({
      tenantId: other.company.id,
      memberId: elsewhere,
      unitId: other.company.id,
      roleKey: 'viewer',
    })
    await assign({
      tenantId: other.company.id,
      memberId: elsewhere,
      unitId: other.tree.sedeSur.id,
      roleKey: 'admin',
    })

    const here = await readMemberPermissions(env, {
      tenantId: company.id,
      shardId: SHARD,
      userId: bea.userId,
    })
    const there = await readMemberPermissions(env, {
      tenantId: other.company.id,
      shardId: SHARD,
      userId: bea.userId,
    })

    expect(here?.memberId).toBe(bea.memberId)
    expect(byPath(here?.permissions.assignments ?? []).map(({ reach }) => reach.path)).toEqual(
      [tree.sedeNorte.path, tree.almacenSur.path].sort(),
    )
    expect(there?.memberId).toBe(elsewhere)
    expect(byPath(there?.permissions.assignments ?? []).map(({ reach }) => reach.path)).toEqual(
      [rootOf(other.company).path, other.tree.sedeSur.path].sort(),
    )
  })

  it('E6: an access on Almacén Norte reads inactive once Sede Norte is deactivated', async () => {
    const { owner, company, tree } = await northwind()
    const marta = await addMember(company, {
      name: 'Marta',
      roles: [
        { role: 'admin', unitId: tree.almacenNorte.id },
        { role: 'member', unitId: tree.sedeSur.id },
      ],
    })

    const response = await deactivateApi(owner.token, company.slug).deactivate(tree.sedeNorte.id)
    expect(response.status).toBe(200)
    const read = await readMemberPermissions(env, {
      tenantId: company.id,
      shardId: SHARD,
      userId: marta.userId,
    })

    expect(byPath(read?.permissions.assignments ?? [])).toEqual(
      byPath([
        { roleKey: 'admin', reach: unit(tree.almacenNorte.path, false) },
        { roleKey: 'member', reach: unit(tree.sedeSur.path) },
      ]),
    )
  })

  it('a member leaving in the shard reads leaving, though the membership in DB_GLOBAL still reads active', async () => {
    const { company, bea } = await northwind()
    await env.DB_SHARD_1.prepare(
      "UPDATE core_member SET status = 'leaving' WHERE tenant_id = ? AND id = ?",
    )
      .bind(company.id, bea.memberId)
      .run()

    const read = await readMemberPermissions(env, {
      tenantId: company.id,
      shardId: SHARD,
      userId: bea.userId,
    })

    expect(read?.permissions.status).toBe('leaving')
    expect(read?.permissions.assignments).toHaveLength(2)
  })

  it('a removed access is gone on the next read: a person’s accesses are never kept', async () => {
    const { company, tree, bea } = await northwind()
    const input = { tenantId: company.id, shardId: SHARD, userId: bea.userId }
    expect(await readMemberPermissions(env, input)).toBeDefined()

    await env.DB_SHARD_1.prepare(
      'DELETE FROM core_member_access WHERE tenant_id = ? AND member_id = ? AND unit_id = ?',
    )
      .bind(company.id, bea.memberId, tree.sedeNorte.id)
      .run()
    const read = await readMemberPermissions(env, input)

    expect(read?.permissions.assignments).toEqual([
      { roleKey: 'member', reach: unit(tree.almacenSur.path) },
    ])
  })
})

describe('memberPermissionsRepo', () => {
  it('reads the member of a user inside the company only, and nothing with no member', async () => {
    const { company, bea } = await northwind()
    const other = await northwind()
    const repo = await memberPermissionsRepo(env, SHARD)

    expect(await repo.read({ tenantId: company.id, userId: bea.userId })).toEqual(
      expect.objectContaining({ memberId: bea.memberId }),
    )
    expect(await repo.read({ tenantId: company.id, userId: other.bea.userId })).toBeUndefined()
    expect(await repo.read({ tenantId: company.id, userId: crypto.randomUUID() })).toBeUndefined()
  })
})

describe('systemRoles', () => {
  it('reads every system role but the owner: the administrator with its six actions, the member and the viewer with none', async () => {
    const { dbs } = countedGlobal()

    const roles = await systemRoles(dbs)

    expect([...roles.keys()].sort()).toEqual(['admin', 'member', 'viewer'])
    expect([...(roles.get('admin') ?? [])].sort()).toEqual(ADMIN_ACTIONS)
    expect(roles.get('member')).toEqual([])
    expect(roles.get('viewer')).toEqual([])
  })

  // The memo is per DB_GLOBAL binding: a second call on the same binding neither queries again nor sees a row
  // written in between; a new binding (a new Worker instance) reads it. The row is removed after.
  it('are read once per DB_GLOBAL binding: a second call does not query again', async () => {
    const first = countedGlobal()
    await systemRoles(first.dbs)
    const prepared = first.state.prepared
    expect(prepared).toBeGreaterThan(0)

    await env.DB_GLOBAL.prepare(
      "INSERT INTO core_role_permission (role_key, action_key, created_at) VALUES ('viewer', 'core.history.view', '2026-12-21T00:00:00.000Z')",
    ).run()
    try {
      const again = await systemRoles(first.dbs)
      const fresh = await systemRoles(countedGlobal().dbs)

      expect(first.state.prepared).toBe(prepared)
      expect(again.get('viewer')).toEqual([])
      expect(fresh.get('viewer')).toEqual(['core.history.view'])
    } finally {
      await env.DB_GLOBAL.prepare(
        "DELETE FROM core_role_permission WHERE role_key = 'viewer' AND action_key = 'core.history.view'",
      ).run()
    }
  })

  it('a failed read is not kept: the next call on the same binding reads again', async () => {
    const { state, dbs } = countedGlobal()
    state.failing = true

    await expect(systemRoles(dbs)).rejects.toThrow()
    state.failing = false
    const roles = await systemRoles(dbs)

    expect([...(roles.get('admin') ?? [])].sort()).toEqual(ADMIN_ACTIONS)
  })
})
