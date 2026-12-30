import { describe, expect, it } from 'vitest'
import {
  addChildUnit,
  addCompanyWithRoles,
  insertAccess,
  join,
  roleOf,
} from './list-my-companies.roles.test-support'
import {
  addCompany,
  type Item,
  list,
  newSession,
  page,
  type Role,
  slugs,
} from './list-my-companies.test-support'

// Ticket #447: each company carries my role in it, read from my accesses on its root unit in its own
// shard (owner > admin > member > viewer), and nothing else of the server's.
describe('GET /api/companies, my role in each company', () => {
  it('@id:companies-447-2 gives my role on the root of each company', async () => {
    const { token, userId } = await newSession()
    const owner = await addCompanyWithRoles(userId, { name: 'Alfa', roles: ['owner'] })
    const admin = await addCompanyWithRoles(userId, { name: 'Beta', roles: ['admin'] })
    const member = await addCompanyWithRoles(userId, { name: 'Gamma', roles: ['member'] })
    const viewer = await addCompanyWithRoles(userId, { name: 'Delta', roles: ['viewer'] })

    const { items } = await page(token)

    expect(roleOf(items, owner.slug)).toBe('owner')
    expect(roleOf(items, admin.slug)).toBe('admin')
    expect(roleOf(items, member.slug)).toBe('member')
    expect(roleOf(items, viewer.slug)).toBe('viewer')
  })

  it('@id:companies-447-4 a role on a unit below the root does not count, and no role on the root gives null', async () => {
    const { token, userId } = await newSession()
    const below = await addCompanyWithRoles(userId, { name: 'Alfa', roles: ['viewer'] })
    await insertAccess(below, { role: 'owner', unitId: await addChildUnit(below.id) })
    const onlyBelow = await addCompanyWithRoles(userId, { name: 'Beta', roles: [] })
    await insertAccess(onlyBelow, { role: 'admin', unitId: await addChildUnit(onlyBelow.id) })
    const none = await addCompanyWithRoles(userId, { name: 'Gamma', roles: [] })

    const { items, total } = await page(token)

    expect(total).toBe(3)
    expect(roleOf(items, below.slug)).toBe('viewer')
    expect(roleOf(items, onlyBelow.slug)).toBeNull()
    expect(roleOf(items, none.slug)).toBeNull()
  })

  it('@id:companies-447-2 a company whose shard part never landed is listed with a null role', async () => {
    const { token, userId } = await newSession()
    // Only the global rows: no root unit, no access (#161).
    const halfCreated = await addCompany(userId, { name: 'Northwind' })

    const { items } = await page(token)

    expect(items).toEqual([
      {
        name: 'Northwind',
        slug: halfCreated.slug,
        altKey: null,
        url: expect.any(String),
        role: null,
      },
    ])
  })

  it('@id:companies-447-2 the answer holds no internal id: no tenant, member or shard id', async () => {
    const { token, userId } = await newSession()
    const company = await addCompanyWithRoles(userId, { name: 'Northwind', roles: ['owner'] })

    const response = await list(token)
    const text = await response.text()
    const { items } = JSON.parse(text) as { items: Item[] }

    expect(Object.keys(items[0] ?? {}).sort()).toEqual(['altKey', 'name', 'role', 'slug', 'url'])
    for (const internal of [company.id, company.memberId, 'shard-1', userId])
      expect(text).not.toContain(internal)
    for (const key of ['tenantId', 'memberId', 'shardId', 'id', 'userId'])
      expect(text).not.toContain(`"${key}"`)
  })

  it('@id:companies-447-2 two people in the same company each get their own role, and only their own companies', async () => {
    const ana = await newSession()
    const bea = await newSession()
    const shared = await addCompanyWithRoles(ana.userId, { name: 'Shared', roles: ['owner'] })
    await join(bea.userId, { tenantId: shared.id, roles: ['viewer'] })
    const anaOnly = await addCompanyWithRoles(ana.userId, { name: 'Ana Co', roles: ['admin'] })
    const beaOnly = await addCompanyWithRoles(bea.userId, { name: 'Bea Co', roles: ['member'] })

    const anaPage = await page(ana.token)
    const beaPage = await page(bea.token, `?userId=${ana.userId}`)

    expect(slugs(anaPage.items).sort()).toEqual([anaOnly.slug, shared.slug].sort())
    expect(roleOf(anaPage.items, shared.slug)).toBe('owner')
    expect(roleOf(anaPage.items, anaOnly.slug)).toBe('admin')
    expect(slugs(beaPage.items).sort()).toEqual([beaOnly.slug, shared.slug].sort())
    expect(roleOf(beaPage.items, shared.slug)).toBe('viewer')
    expect(roleOf(beaPage.items, beaOnly.slug)).toBe('member')
  })

  it('@id:companies-447-2 a suspended membership is not listed, whatever its roles, and a leaving one neither', async () => {
    const ana = await newSession()
    const bea = await newSession()
    const active = await addCompanyWithRoles(ana.userId, { name: 'Alfa', roles: ['member'] })
    await addCompanyWithRoles(ana.userId, {
      name: 'Beta',
      roles: ['owner'],
      memberStatus: 'suspended',
    })
    await addCompanyWithRoles(ana.userId, {
      name: 'Gamma',
      roles: ['owner'],
      memberStatus: 'leaving',
    })
    // Bea is active where Ana is suspended: her role there never reaches Ana.
    const suspendedForAna = await addCompanyWithRoles(bea.userId, {
      name: 'Delta',
      roles: ['owner'],
    })
    await join(ana.userId, {
      tenantId: suspendedForAna.id,
      roles: ['admin'],
      memberStatus: 'suspended',
    })

    const { items, total } = await page(ana.token)

    expect(items).toEqual([
      {
        name: 'Alfa',
        slug: active.slug,
        altKey: null,
        url: expect.any(String),
        role: 'member',
      },
    ])
    expect(total).toBe(1)
  })

  // Seeding 100 companies takes about 2 s alone; with the whole suite in parallel it passed 5 s.
  it('@id:companies-447-2 more companies than one query can hold still each get their role', async () => {
    const { token, userId } = await newSession()
    const roles: Role[] = ['owner', 'admin', 'member', 'viewer']
    // Two bound parameters per company and D1's limit of 100: the read goes in chunks of at most 45.
    const count = 100
    const expected = new Map<string, Role>()
    for (let i = 0; i < count; i++) {
      const role = roles[i % roles.length] as Role
      const { slug } = await addCompanyWithRoles(userId, {
        name: `Company ${String(i).padStart(3, '0')}`,
        roles: [role],
      })
      expected.set(slug, role)
    }

    const { items, total } = await page(token, '?pageSize=100')

    expect(total).toBe(count)
    expect(items).toHaveLength(count)
    for (const item of items) expect(item.role, item.name).toBe(expected.get(item.slug))
  }, 15_000)
})
