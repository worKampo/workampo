import { env, exports } from 'cloudflare:workers'
import { newEmail } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { me, sessionToken, signIn } from '../../../access/access.test-support'

const ORIGIN = 'https://app.test'
const AT = '2026-11-24T00:00:00.000Z'

type Company = { id: string; slug: string; name: string; altKey: string }

async function newSession() {
  const token = sessionToken(await signIn({ email: newEmail() }))
  const { id } = await (await me(token)).json<{ id: string }>()

  return { token, userId: id }
}

async function createCompany(
  token: string,
  {
    name = 'Northwind Logistics',
    defaultLanguage = 'es',
  }: { name?: string; defaultLanguage?: 'en' | 'es' } = {},
) {
  const slug = `northwind-${crypto.randomUUID().slice(0, 8)}`
  const response = await exports.default.fetch(`${ORIGIN}/api/companies`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: `__Host-session=${token}`,
      'Idempotency-Key': crypto.randomUUID(),
    },
    body: JSON.stringify({ name, slug, defaultLanguage, userName: 'Ana' }),
  })
  expect(response.status).toBe(201)

  return response.json<Company>()
}

const context = (token: string, slug: string) =>
  exports.default.fetch(`${ORIGIN}/api/t/${slug}/`, {
    headers: { Cookie: `__Host-session=${token}` },
  })

// Another person in the company with these roles on these units (the root when none is given).
async function addMember(company: Company, accesses: { role: string; unitId?: string }[]) {
  const person = await newSession()
  const memberId = crypto.randomUUID()
  // The index row and the member in the shard, with one id, as creation writes them.
  await env.DB_GLOBAL.prepare(
    "INSERT INTO core_user_membership (id, tenant_id, user_id, status, main_role, created_at, updated_at, updated_by) VALUES (?, ?, ?, 'active', NULL, ?, ?, ?)",
  )
    .bind(memberId, company.id, person.userId, AT, AT, person.userId)
    .run()
  await env.DB_SHARD_1.prepare(
    "INSERT INTO core_member (id, tenant_id, user_id, status, name, email, avatar_key, alt_key, copied_at, created_at, updated_at, updated_by) VALUES (?, ?, ?, 'active', 'Bea', ?, NULL, NULL, ?, ?, ?, ?)",
  )
    .bind(memberId, company.id, person.userId, newEmail(), AT, AT, AT, person.userId)
    .run()
  for (const { role, unitId = company.id } of accesses)
    await env.DB_SHARD_1.prepare(
      'INSERT INTO core_member_access (id, tenant_id, member_id, role_key, unit_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
      .bind(crypto.randomUUID(), company.id, memberId, role, unitId, AT)
      .run()

  return person
}

async function addChildUnit(company: Company) {
  const id = crypto.randomUUID()
  await env.DB_SHARD_1.prepare(
    "INSERT INTO core_unit (id, tenant_id, parent_id, name, kind, path, attributes, is_active, created_at, updated_at, updated_by) VALUES (?, ?, ?, 'Almacén', 'department', ?, '{}', 1, ?, ?, ?)",
  )
    .bind(id, company.id, company.id, `${company.id}/${id}/`, AT, AT, company.id)
    .run()

  return id
}

// The shard batch never landed: only the global rows stay, the shard member included in what is lost.
async function loseShardPart(company: Company) {
  await env.DB_SHARD_1.batch(
    ['core_member_access', 'core_company_config', 'core_member', 'core_unit'].map((table) =>
      env.DB_SHARD_1.prepare(`DELETE FROM ${table} WHERE tenant_id = ?`).bind(company.id),
    ),
  )
}

// The same lost batch, but the shard member stays behind, as the acceptance scenario leaves it.
async function loseShardPartKeepingMembers(company: Company) {
  await env.DB_SHARD_1.batch(
    ['core_member_access', 'core_company_config', 'core_unit'].map((table) =>
      env.DB_SHARD_1.prepare(`DELETE FROM ${table} WHERE tenant_id = ?`).bind(company.id),
    ),
  )
}

async function shardRows(company: Company) {
  return env.DB_SHARD_1.prepare(
    'SELECT (SELECT COUNT(*) FROM core_unit WHERE tenant_id = ?1) AS units, (SELECT COUNT(*) FROM core_member_access WHERE tenant_id = ?1) AS accesses, (SELECT COUNT(*) FROM core_company_config WHERE tenant_id = ?1) AS profiles',
  )
    .bind(company.id)
    .first()
}

describe('GET /api/t/:slug/ of a half-created company', () => {
  it('@id:companies-161-1 completes it once for its creator, with the language chosen', async () => {
    const { token } = await newSession()
    const company = await createCompany(token, { defaultLanguage: 'es' })
    await loseShardPart(company)

    const first = await context(token, company.slug)
    const again = await context(token, company.slug)

    expect(first.status).toBe(200)
    expect(await first.json()).toMatchObject({ role: 'owner', defaultLanguage: 'es' })
    expect(again.status).toBe(200)
    expect(await shardRows(company)).toEqual({ units: 1, accesses: 1, profiles: 1 })
  })

  it('@id:companies-161-1 a request kept before the language uses the default one', async () => {
    const { token } = await newSession()
    const company = await createCompany(token, { defaultLanguage: 'es' })
    await loseShardPart(company)
    await env.DB_GLOBAL.prepare(
      'UPDATE core_company_creation_request SET default_language = NULL WHERE tenant_id = ?',
    )
      .bind(company.id)
      .run()

    expect(await (await context(token, company.slug)).json()).toMatchObject({
      role: 'owner',
      defaultLanguage: 'en',
    })
  })

  it('@id:companies-161-1 another member gets 404 and completes nothing', async () => {
    const { token } = await newSession()
    const company = await createCompany(token)
    const other = await addMember(company, [])
    await loseShardPart(company)

    const response = await context(other.token, company.slug)

    expect(response.status).toBe(404)
    expect(await shardRows(company)).toEqual({ units: 0, accesses: 0, profiles: 0 })
  })

  it('@id:companies-161-1 completes it for its creator when the shard member stayed', async () => {
    const { token } = await newSession()
    const company = await createCompany(token, { defaultLanguage: 'es' })
    await loseShardPartKeepingMembers(company)

    const first = await context(token, company.slug)
    const again = await context(token, company.slug)

    expect(first.status).toBe(200)
    expect(await first.json()).toMatchObject({ role: 'owner', defaultLanguage: 'es' })
    expect(again.status).toBe(200)
    expect(await shardRows(company)).toEqual({ units: 1, accesses: 1, profiles: 1 })
  })

  it('@id:companies-161-1 another member whose shard member stayed gets 404 and completes nothing', async () => {
    const { token } = await newSession()
    const company = await createCompany(token)
    const other = await addMember(company, [])
    await loseShardPartKeepingMembers(company)

    const response = await context(other.token, company.slug)

    expect(response.status).toBe(404)
    expect(await shardRows(company)).toEqual({ units: 0, accesses: 0, profiles: 0 })
  })
})

describe('GET /api/t/:slug/', () => {
  it('@id:companies-90-1 gives the owner the name, the slug, the code and the owner role, nothing else', async () => {
    const { token } = await newSession()
    const company = await createCompany(token)

    const response = await context(token, company.slug)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      name: 'Northwind Logistics',
      slug: company.slug,
      altKey: company.altKey,
      role: 'owner',
      access: { role: 'owner', unit: null, more: 0 },
      defaultLanguage: 'es',
      country: 'ES',
      timeZone: 'Europe/Madrid',
      version: 1,
      configVersion: 1,
      seesPeople: true,
    })
  })

  it('@id:companies-90-1 gives a long unicode name back exactly', async () => {
    const { token } = await newSession()
    const name = 'Cooperativa Agrícola Ñandú <b>Ελλάδα</b> 日本 — Sociedad Limitada Unipersonal'
    const company = await createCompany(token, { name })

    expect(await (await context(token, company.slug)).json()).toMatchObject({ name })
  })

  it('@id:companies-90-1 gives the role the member holds on the root, not one below it', async () => {
    const { token } = await newSession()
    const company = await createCompany(token)
    const child = await addChildUnit(company)

    const viewer = await addMember(company, [{ role: 'viewer' }])
    const admin = await addMember(company, [{ role: 'admin' }])
    const childAdmin = await addMember(company, [
      { role: 'viewer' },
      { role: 'owner', unitId: child },
    ])

    expect(await (await context(viewer.token, company.slug)).json()).toMatchObject({
      role: 'viewer',
    })
    expect(await (await context(admin.token, company.slug)).json()).toMatchObject({ role: 'admin' })
    expect(await (await context(childAdmin.token, company.slug)).json()).toMatchObject({
      role: 'viewer',
    })
  })

  // A member whose only access is below the root is not among these: since #73 they enter with no role (below).
  // And since #73 a member with no access on a unit that is on is let in by no one: 403 no_access (E20).
  it('@id:companies-73-20 a member without any access gets 403 no_access with the company name, never owner', async () => {
    const { token } = await newSession()
    const company = await createCompany(token)
    const withoutAccess = await addMember(company, [])
    await env.DB_SHARD_1.prepare(
      'DELETE FROM core_member_access WHERE tenant_id = ? AND unit_id = ?',
    )
      .bind(company.id, company.id)
      .run()

    for (const person of [{ token }, withoutAccess]) {
      const response = await context(person.token, company.slug)
      expect(response.status).toBe(403)
      expect(await response.json()).toMatchObject({
        code: 'companies.no_access',
        company: 'Northwind Logistics',
      })
    }
  })

  it('@id:companies-73-18 a member whose only access is an admin role below the root enters with no role', async () => {
    const { token } = await newSession()
    const company = await createCompany(token)
    const child = await addChildUnit(company)
    const branchAdmin = await addMember(company, [{ role: 'admin', unitId: child }])
    const branchOwner = await addMember(company, [{ role: 'owner', unitId: child }])

    for (const { person, held } of [
      { person: branchAdmin, held: 'admin' },
      { person: branchOwner, held: 'owner' },
    ]) {
      const response = await context(person.token, company.slug)
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({
        name: 'Northwind Logistics',
        slug: company.slug,
        altKey: company.altKey,
        role: null,
        access: { role: held, unit: 'Almacén', more: 0 },
        defaultLanguage: 'es',
        country: 'ES',
        timeZone: 'Europe/Madrid',
        version: 1,
        configVersion: 1,
        seesPeople: true,
      })
    }
  })

  it('@id:companies-770-4 says one access and how many more there are, only of units that are on', async () => {
    const { token } = await newSession()
    const company = await createCompany(token)
    const child = await addChildUnit(company)
    const off = await addChildUnit(company)
    const person = await addMember(company, [
      { role: 'viewer' },
      { role: 'admin', unitId: child },
      { role: 'admin', unitId: off },
    ])
    await env.DB_SHARD_1.prepare('UPDATE core_unit SET is_active = 0 WHERE id = ?').bind(off).run()

    expect(await (await context(person.token, company.slug)).json()).toMatchObject({
      role: 'viewer',
      access: { role: 'viewer', unit: null, more: 1 },
    })
  })

  it('@id:companies-410-2 says whether the member sees people on some unit: owners and admins, also of one branch', async () => {
    const { token } = await newSession()
    const company = await createCompany(token)
    const child = await addChildUnit(company)
    const seesPeople = async (person: { token: string }) =>
      (await (await context(person.token, company.slug)).json<{ seesPeople: boolean }>()).seesPeople

    expect(await seesPeople({ token })).toBe(true)
    for (const { accesses, expected } of [
      { accesses: [{ role: 'admin' }], expected: true },
      { accesses: [{ role: 'admin', unitId: child }], expected: true },
      { accesses: [{ role: 'viewer' }, { role: 'admin', unitId: child }], expected: true },
      { accesses: [{ role: 'member' }], expected: false },
      { accesses: [{ role: 'viewer' }, { role: 'member', unitId: child }], expected: false },
    ])
      expect(await seesPeople(await addMember(company, accesses))).toBe(expected)
  })

  it('@id:companies-410-2 an admin role on a unit turned off shows them nobody', async () => {
    const { token } = await newSession()
    const company = await createCompany(token)
    const child = await addChildUnit(company)
    const person = await addMember(company, [{ role: 'viewer' }, { role: 'admin', unitId: child }])
    await env.DB_SHARD_1.prepare('UPDATE core_unit SET is_active = 0 WHERE id = ?')
      .bind(child)
      .run()

    expect(await (await context(person.token, company.slug)).json()).toMatchObject({
      seesPeople: false,
    })
  })

  it('@id:companies-90-12 a member of another company gets the same 404 as for a missing one', async () => {
    const ana = await newSession()
    const anaCompany = await createCompany(ana.token)
    const bea = await newSession()
    await createCompany(bea.token)

    const foreign = await context(bea.token, anaCompany.slug)
    const missing = await context(bea.token, 'missing-company')

    expect(foreign.status).toBe(404)
    expect(await foreign.text()).toBe(await missing.text())
  })

  // Both on the one local shard, with different defaults: a read by anything but the tenant shows.
  it('@id:access-94-4 R8 gives each member the default language of their own company', async () => {
    const ana = await newSession()
    const anaCompany = await createCompany(ana.token, { defaultLanguage: 'es' })
    const bea = await newSession()
    const beaCompany = await createCompany(bea.token, { name: 'Sol Bakery', defaultLanguage: 'en' })

    expect(await (await context(ana.token, anaCompany.slug)).json()).toMatchObject({
      defaultLanguage: 'es',
    })
    expect(await (await context(bea.token, beaCompany.slug)).json()).toMatchObject({
      defaultLanguage: 'en',
    })
  })
})
