import { env, exports } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import {
  AT,
  type MemberStatus,
  newSession,
  page,
  random,
  slugs,
} from './list-my-companies.test-support'

// Ticket #455, E9 (ADR-0095 point 3): my companies read the index, `core_memberships` in DB_GLOBAL; the
// role of each is still the one of my accesses on its root unit in the shard, as before. The legacy
// global `core_members` is read by nothing.

type Role = 'owner' | 'admin' | 'member' | 'viewer'

type Membership = {
  name: string
  memberStatus?: MemberStatus
  roles?: Role[]
  // The index row (the default), only the legacy global row, or both with these statuses.
  rows?: 'index' | 'legacy' | { index: MemberStatus; legacy: MemberStatus }
}

// A company in DB_GLOBAL, my membership in the tables `rows` names, and in the shard the root unit, my
// member and my accesses on the root. One id for the index row, the legacy row, the member and the
// accesses, as creation writes them.
async function addCompany(userId: string, membership: Membership) {
  const { name, memberStatus = 'active', roles = ['owner'], rows = 'index' } = membership
  const id = crypto.randomUUID()
  const memberId = crypto.randomUUID()
  const slug = `co-${random()}`
  const statuses: { index?: MemberStatus; legacy?: MemberStatus } =
    typeof rows === 'object' ? rows : { [rows]: memberStatus }
  const global = [
    env.DB_GLOBAL.prepare(
      "INSERT INTO core_companies (id, slug, name, shard_id, status, created_at, updated_at, updated_by) VALUES (?, ?, ?, 'shard-1', 'active', ?, ?, ?)",
    ).bind(id, slug, name, AT, AT, userId),
  ]
  if (statuses.index)
    global.push(
      env.DB_GLOBAL.prepare(
        'INSERT INTO core_memberships (id, tenant_id, user_id, status, main_role, created_at, updated_at, updated_by) VALUES (?, ?, ?, ?, NULL, ?, ?, ?)',
      ).bind(memberId, id, userId, statuses.index, AT, AT, userId),
    )
  if (statuses.legacy)
    global.push(
      env.DB_GLOBAL.prepare(
        'INSERT INTO core_members (id, tenant_id, user_id, status, created_at, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
      ).bind(memberId, id, userId, statuses.legacy, AT, AT, userId),
    )
  await env.DB_GLOBAL.batch(global)
  await env.DB_SHARD_1.batch([
    env.DB_SHARD_1.prepare(
      "INSERT INTO core_units (id, tenant_id, parent_id, name, kind, path, attributes, is_active, created_at, updated_at, updated_by) VALUES (?, ?, NULL, ?, 'company', ?, '{}', 1, ?, ?, ?)",
    ).bind(id, id, name, `${id}/`, AT, AT, userId),
    env.DB_SHARD_1.prepare(
      "INSERT INTO core_members (id, tenant_id, user_id, status, name, email, avatar_key, alt_key, copied_at, created_at, updated_at, updated_by) VALUES (?, ?, ?, ?, 'Ana', ?, NULL, NULL, ?, ?, ?, ?)",
    ).bind(memberId, id, userId, memberStatus, `ana-${random()}@example.com`, AT, AT, AT, userId),
    ...roles.map((role) =>
      env.DB_SHARD_1.prepare(
        'INSERT INTO core_assignments (id, tenant_id, member_id, role_key, unit_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      ).bind(crypto.randomUUID(), id, memberId, role, id, AT),
    ),
  ])

  return { id, slug }
}

describe('GET /api/companies reads the index', () => {
  it.fails('@id:companies-455-4 lists my active memberships of the index with their role, and not the suspended one', async () => {
    const { token, userId } = await newSession()
    const northwind = await addCompany(userId, { name: 'Northwind', roles: ['admin'] })
    const sol = await addCompany(userId, { name: 'Sol Bakery', roles: ['viewer', 'member'] })
    await addCompany(userId, { name: 'Clínica Norte', memberStatus: 'suspended' })

    const { items, total } = await page(token)

    expect(total).toBe(2)
    expect(slugs(items)).toEqual([northwind.slug, sol.slug])
    expect(items.map(({ name, role }) => ({ name, role }))).toEqual([
      { name: 'Northwind', role: 'admin' },
      { name: 'Sol Bakery', role: 'member' },
    ])
  })

  it.fails('@id:companies-455-4 a membership only in the legacy global table is not listed', async () => {
    const { token, userId } = await newSession()
    const indexed = await addCompany(userId, { name: 'Alfa' })
    await addCompany(userId, { name: 'Beta', rows: 'legacy' })

    const { items, total } = await page(token)

    expect(total).toBe(1)
    expect(slugs(items)).toEqual([indexed.slug])
  })

  it.fails('@id:companies-455-4 the status that counts is the index one, not the legacy one', async () => {
    const { token, userId } = await newSession()
    const listed = await addCompany(userId, {
      name: 'Alfa',
      rows: { index: 'active', legacy: 'suspended' },
    })
    await addCompany(userId, { name: 'Beta', rows: { index: 'leaving', legacy: 'active' } })

    const { items } = await page(token)

    expect(slugs(items)).toEqual([listed.slug])
  })

  it.fails('@id:companies-455-4 paginates as before: by name, with the total of every page', async () => {
    const { token, userId } = await newSession()
    const [alfa, beta, gamma] = [
      await addCompany(userId, { name: 'Alfa' }),
      await addCompany(userId, { name: 'Beta' }),
      await addCompany(userId, { name: 'Gamma' }),
    ]

    const first = await page(token, '?page=1&pageSize=2')
    const second = await page(token, '?page=2&pageSize=2')

    expect(slugs(first.items)).toEqual([alfa.slug, beta.slug])
    expect(slugs(second.items)).toEqual([gamma.slug])
    expect([first.total, second.total]).toEqual([3, 3])
    expect(first.counts).toEqual({})
  })

  it.fails("@id:companies-455-4 another person's index rows never show in my list", async () => {
    const ana = await newSession()
    const bea = await newSession()
    const mine = await addCompany(ana.userId, { name: 'Alfa' })
    await addCompany(bea.userId, { name: 'Beta' })

    const { items, total } = await page(ana.token)

    expect(total).toBe(1)
    expect(slugs(items)).toEqual([mine.slug])
  })

  it.fails('@id:companies-455-4 a company I create is listed from the index, with the owner role', async () => {
    const { token, userId } = await newSession()
    const slug = `northwind-${random()}`
    const created = await exports.default.fetch('https://app.test/api/companies', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `__Host-session=${token}`,
        'Idempotency-Key': crypto.randomUUID(),
      },
      body: JSON.stringify({ name: 'Northwind', slug, defaultLanguage: 'es', userName: 'Ana' }),
    })
    expect(created.status).toBe(201)
    // Without the legacy row only the index can list it.
    await env.DB_GLOBAL.prepare('DELETE FROM core_members WHERE user_id = ?').bind(userId).run()

    const { items } = await page(token)

    expect(items).toMatchObject([{ slug, role: 'owner' }])
  })
})
