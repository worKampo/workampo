import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import type { MemberAccess, SystemRoles } from '#domain/companies/permissions/can'
import { addMember as addToCompany, assign } from '../../copies/copies.rows.test-support'
import { deactivateApi } from '../../units/deactivate-unit/deactivate-unit.test-support'
import { addMember, ownCompany, rootOf, seedNorthwind } from '../../units/units.test-support'

// Ticket #591: the single read point of a member's access, what `can()` of #74 receives. One batch in the
// shard reads the member of a user in the company, with the role, the unit path and the unit state of each of
// their accesses; the system roles come from DB_GLOBAL once per binding (once per Worker instance). A person's
// accesses are never kept between calls.
//
// The read point does not exist yet: it is loaded at run time, so the tests compile and only their `it.fails`
// tests fail until it does. The implementer turns the loader into a plain import, and keeps the shape below as
// the one place to adapt if the final signatures differ.

type Dbs = typeof env

type MemberAccessModule = {
  systemRoles: (dbs: Dbs) => Promise<SystemRoles>
  memberAccessRepo: (
    dbs: Dbs,
    shardId: string,
  ) => Promise<{
    // The member of the user in the company and their accesses; undefined with no member.
    read: (input: { tenantId: string; userId: string }) => Promise<{ memberId: string } | undefined>
  }>
  readMemberAccess: (
    dbs: Dbs,
    input: { tenantId: string; shardId: string; userId: string },
  ) => Promise<{ memberId: string; access: MemberAccess } | undefined>
}

async function loadMemberAccess() {
  const path = './member-access.d1.repo'
  const module: MemberAccessModule = await import(/* @vite-ignore */ path)
  return module
}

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

describe('readMemberAccess', () => {
  it.fails('gives a member’s id, status and accesses, each with its role, unit path and state, and the system roles', async () => {
    const { readMemberAccess } = await loadMemberAccess()
    const { company, tree, bea } = await northwind()

    const read = await readMemberAccess(env, {
      tenantId: company.id,
      shardId: SHARD,
      userId: bea.userId,
    })

    expect(read?.memberId).toBe(bea.memberId)
    expect(read?.access.status).toBe('active')
    expect(byPath(read?.access.assignments ?? [])).toEqual(
      byPath([
        { roleKey: 'admin', reach: unit(tree.sedeNorte.path) },
        { roleKey: 'member', reach: unit(tree.almacenSur.path) },
      ]),
    )
    expect([...(read?.access.roles.get('admin') ?? [])].sort()).toEqual(ADMIN_ACTIONS)
  })

  it.fails('the system roles hold only the administrator’s six actions; member, viewer and owner have no entry', async () => {
    const { readMemberAccess } = await loadMemberAccess()
    const { company, bea } = await northwind()

    const read = await readMemberAccess(env, {
      tenantId: company.id,
      shardId: SHARD,
      userId: bea.userId,
    })
    const roles = read?.access.roles

    expect([...(roles?.keys() ?? [])]).toEqual(['admin'])
    expect(roles?.has('member')).toBe(false)
    expect(roles?.has('viewer')).toBe(false)
    expect(roles?.has('owner')).toBe(false)
  })

  it.fails('gives the owner their access on the root', async () => {
    const { readMemberAccess } = await loadMemberAccess()
    const { owner, company } = await northwind()

    const read = await readMemberAccess(env, {
      tenantId: company.id,
      shardId: SHARD,
      userId: owner.userId,
    })

    expect(read?.access.status).toBe('active')
    expect(read?.access.assignments).toEqual([
      { roleKey: 'owner', reach: unit(rootOf(company).path) },
    ])
  })

  it.fails('a member with no access reads active with no assignments', async () => {
    const { readMemberAccess } = await loadMemberAccess()
    const { company } = await northwind()
    const luis = await addMember(company, { name: 'Luis', roles: [] })

    const read = await readMemberAccess(env, {
      tenantId: company.id,
      shardId: SHARD,
      userId: luis.userId,
    })

    expect(read).toEqual({
      memberId: luis.memberId,
      access: expect.objectContaining({ status: 'active', assignments: [] }),
    })
  })

  it.fails('undefined for a person of another company and for a user with no member', async () => {
    const { readMemberAccess } = await loadMemberAccess()
    const { company } = await northwind()
    const other = await northwind()

    // The read point answers: undefined is its answer, not a failed load.
    expect(
      await readMemberAccess(env, {
        tenantId: company.id,
        shardId: SHARD,
        userId: other.bea.userId,
      }),
    ).toBeUndefined()
    expect(
      await readMemberAccess(env, {
        tenantId: company.id,
        shardId: SHARD,
        userId: crypto.randomUUID(),
      }),
    ).toBeUndefined()
    expect(
      await readMemberAccess(env, {
        tenantId: other.company.id,
        shardId: SHARD,
        userId: other.bea.userId,
      }),
    ).toBeDefined()
  })

  it.fails('no access of the same person in another company leaks into this one', async () => {
    const { readMemberAccess } = await loadMemberAccess()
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

    const here = await readMemberAccess(env, {
      tenantId: company.id,
      shardId: SHARD,
      userId: bea.userId,
    })
    const there = await readMemberAccess(env, {
      tenantId: other.company.id,
      shardId: SHARD,
      userId: bea.userId,
    })

    expect(here?.memberId).toBe(bea.memberId)
    expect(byPath(here?.access.assignments ?? []).map(({ reach }) => reach.path)).toEqual(
      [tree.sedeNorte.path, tree.almacenSur.path].sort(),
    )
    expect(there?.memberId).toBe(elsewhere)
    expect(byPath(there?.access.assignments ?? []).map(({ reach }) => reach.path)).toEqual(
      [rootOf(other.company).path, other.tree.sedeSur.path].sort(),
    )
  })

  it.fails('E6: an access on Almacén Norte reads inactive once Sede Norte is deactivated', async () => {
    const { readMemberAccess } = await loadMemberAccess()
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
    const read = await readMemberAccess(env, {
      tenantId: company.id,
      shardId: SHARD,
      userId: marta.userId,
    })

    expect(byPath(read?.access.assignments ?? [])).toEqual(
      byPath([
        { roleKey: 'admin', reach: unit(tree.almacenNorte.path, false) },
        { roleKey: 'member', reach: unit(tree.sedeSur.path) },
      ]),
    )
  })

  it.fails('a member leaving in the shard reads leaving, though the membership in DB_GLOBAL still reads active', async () => {
    const { readMemberAccess } = await loadMemberAccess()
    const { company, bea } = await northwind()
    await env.DB_SHARD_1.prepare(
      "UPDATE core_members SET status = 'leaving' WHERE tenant_id = ? AND id = ?",
    )
      .bind(company.id, bea.memberId)
      .run()

    const read = await readMemberAccess(env, {
      tenantId: company.id,
      shardId: SHARD,
      userId: bea.userId,
    })

    expect(read?.access.status).toBe('leaving')
    expect(read?.access.assignments).toHaveLength(2)
  })

  it.fails('a removed access is gone on the next read: a person’s accesses are never kept', async () => {
    const { readMemberAccess } = await loadMemberAccess()
    const { company, tree, bea } = await northwind()
    const input = { tenantId: company.id, shardId: SHARD, userId: bea.userId }
    expect(await readMemberAccess(env, input)).toBeDefined()

    await env.DB_SHARD_1.prepare(
      'DELETE FROM core_assignments WHERE tenant_id = ? AND member_id = ? AND unit_id = ?',
    )
      .bind(company.id, bea.memberId, tree.sedeNorte.id)
      .run()
    const read = await readMemberAccess(env, input)

    expect(read?.access.assignments).toEqual([
      { roleKey: 'member', reach: unit(tree.almacenSur.path) },
    ])
  })
})

describe('memberAccessRepo', () => {
  it.fails('reads the member of a user inside the company only, and nothing with no member', async () => {
    const { memberAccessRepo } = await loadMemberAccess()
    const { company, bea } = await northwind()
    const other = await northwind()
    const repo = await memberAccessRepo(env, SHARD)

    expect(await repo.read({ tenantId: company.id, userId: bea.userId })).toEqual(
      expect.objectContaining({ memberId: bea.memberId }),
    )
    expect(await repo.read({ tenantId: company.id, userId: other.bea.userId })).toBeUndefined()
    expect(await repo.read({ tenantId: company.id, userId: crypto.randomUUID() })).toBeUndefined()
  })
})

describe('systemRoles', () => {
  it.fails('reads core_role_permissions: only the administrator, with its six actions', async () => {
    const { systemRoles } = await loadMemberAccess()
    const { dbs } = countedGlobal()

    const roles = await systemRoles(dbs)

    expect([...roles.keys()]).toEqual(['admin'])
    expect([...(roles.get('admin') ?? [])].sort()).toEqual(ADMIN_ACTIONS)
  })

  // The memo is per DB_GLOBAL binding: a second call on the same binding neither queries again nor sees a row
  // written in between; a new binding (a new Worker instance) reads it. The row is removed after.
  it.fails('are read once per DB_GLOBAL binding: a second call does not query again', async () => {
    const { systemRoles } = await loadMemberAccess()
    const first = countedGlobal()
    await systemRoles(first.dbs)
    const prepared = first.state.prepared
    expect(prepared).toBeGreaterThan(0)

    await env.DB_GLOBAL.prepare(
      "INSERT INTO core_role_permissions (role_key, action_key, created_at) VALUES ('viewer', 'core.history.view', '2026-12-21T00:00:00.000Z')",
    ).run()
    try {
      const again = await systemRoles(first.dbs)
      const fresh = await systemRoles(countedGlobal().dbs)

      expect(first.state.prepared).toBe(prepared)
      expect(again.has('viewer')).toBe(false)
      expect(fresh.get('viewer')).toEqual(['core.history.view'])
    } finally {
      await env.DB_GLOBAL.prepare(
        "DELETE FROM core_role_permissions WHERE role_key = 'viewer' AND action_key = 'core.history.view'",
      ).run()
    }
  })

  it.fails('a failed read is not kept: the next call on the same binding reads again', async () => {
    const { systemRoles } = await loadMemberAccess()
    const { state, dbs } = countedGlobal()
    state.failing = true

    await expect(systemRoles(dbs)).rejects.toThrow()
    state.failing = false
    const roles = await systemRoles(dbs)

    expect([...(roles.get('admin') ?? [])].sort()).toEqual(ADMIN_ACTIONS)
  })
})
