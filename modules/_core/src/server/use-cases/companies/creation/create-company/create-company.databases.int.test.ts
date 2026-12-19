import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { me } from '../../../access/access.test-support'
import {
  type Company,
  context,
  newSession,
  newSlug,
  post,
  valid,
} from './create-company.test-support'

// Ticket #455 (ADR-0095): creating a company writes the company, its code and my index row
// (`core_memberships`) in DB_GLOBAL, still the legacy global `core_members` row (ADR-0033 Expand), and in
// its shard my member (`core_members`, with the copy of my data), the root unit named as the company, my
// owner access and the profile. The index row, the shard member, the legacy row and my access share one id.

const ALT_KEY = /^[BCDFGHJKLMNPRSTVWXYZ]{3}-[0-9]{4}$/

type Me = { id: string; email: string; altKey: string | null }

async function create(
  token: string,
  { body = {}, key = crypto.randomUUID() }: { body?: Record<string, unknown>; key?: string } = {},
) {
  const response = await post(token, { body: { ...valid, slug: newSlug(), ...body }, key })
  expect(response.status).toBe(201)

  return response.json<Company>()
}

const indexRows = (tenantId: string) =>
  env.DB_GLOBAL.prepare(
    'SELECT id, user_id, status, main_role FROM core_memberships WHERE tenant_id = ?',
  )
    .bind(tenantId)
    .all()

const legacyRows = (tenantId: string) =>
  env.DB_GLOBAL.prepare('SELECT id, user_id, status FROM core_members WHERE tenant_id = ?')
    .bind(tenantId)
    .all()

const shardMembers = (tenantId: string) =>
  env.DB_SHARD_1.prepare(
    'SELECT id, user_id, status, name, email, avatar_key, alt_key, copied_at FROM core_members WHERE tenant_id = ?',
  )
    .bind(tenantId)
    .all()

const companyAltKey = async (tenantId: string) =>
  (
    await env.DB_GLOBAL.prepare('SELECT alt_key FROM core_companies WHERE id = ?')
      .bind(tenantId)
      .first<{ alt_key: string | null }>()
  )?.alt_key

async function userRow(userId: string) {
  return env.DB_GLOBAL.prepare(
    'SELECT name, email, avatar_key, alt_key, updated_at FROM core_users WHERE id = ?',
  )
    .bind(userId)
    .first<{
      name: string | null
      email: string
      avatar_key: string | null
      alt_key: string | null
      updated_at: string
    }>()
}

async function counts(tenantId: string) {
  const one = async (db: typeof env.DB_GLOBAL, table: string) =>
    (
      await db
        .prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE tenant_id = ?`)
        .bind(tenantId)
        .first<{ n: number }>()
    )?.n

  return {
    index: await one(env.DB_GLOBAL, 'core_memberships'),
    legacy: await one(env.DB_GLOBAL, 'core_members'),
    members: await one(env.DB_SHARD_1, 'core_members'),
    units: await one(env.DB_SHARD_1, 'core_units'),
    assignments: await one(env.DB_SHARD_1, 'core_assignments'),
  }
}

const ONE_OF_EACH = { index: 1, legacy: 1, members: 1, units: 1, assignments: 1 }

describe('POST /api/companies writes the index in DB_GLOBAL and the member in its shard', () => {
  it.fails('@id:companies-455-2 my index row is active with the main role owner, and the legacy row is still written with the same id', async () => {
    const { token, userId } = await newSession()

    const company = await create(token)

    const index = await indexRows(company.id)
    expect(index.results).toEqual([
      { id: expect.any(String), user_id: userId, status: 'active', main_role: 'owner' },
    ])
    expect((await legacyRows(company.id)).results).toEqual([
      { id: index.results[0]?.id, user_id: userId, status: 'active' },
    ])
  })

  it.fails('@id:companies-455-2 the shard holds my member, with the same id, my owner access and the copy of my data', async () => {
    const { token, userId } = await newSession()

    const company = await create(token, { body: { userName: 'Ana' } })

    const user = await userRow(userId)
    const [index] = (await indexRows(company.id)).results
    expect((await shardMembers(company.id)).results).toEqual([
      {
        id: index?.id,
        user_id: userId,
        status: 'active',
        name: 'Ana',
        email: user?.email,
        avatar_key: null,
        alt_key: user?.alt_key,
        copied_at: user?.updated_at,
      },
    ])
    expect(user?.alt_key).toMatch(ALT_KEY)
    expect(
      await env.DB_SHARD_1.prepare(
        'SELECT member_id, role_key, unit_id FROM core_assignments WHERE tenant_id = ?',
      )
        .bind(company.id)
        .all(),
    ).toMatchObject({ results: [{ member_id: index?.id, role_key: 'owner', unit_id: company.id }] })
  })

  it.fails('@id:companies-455-2 the copy carries the name the account already had, not the one sent', async () => {
    const { token, userId } = await newSession()
    await env.DB_GLOBAL.prepare("UPDATE core_users SET name = 'Bea Núñez' WHERE id = ?")
      .bind(userId)
      .run()

    const company = await create(token, { body: { userName: 'Otra' } })

    expect((await shardMembers(company.id)).results).toMatchObject([{ name: 'Bea Núñez' }])
  })

  it.fails('@id:companies-455-2 the root unit of the shard has the name of the company, in NFC', async () => {
    const { token } = await newSession()
    const name = 'Coöperativa Ñandú 日本'

    const company = await create(token, { body: { name: name.normalize('NFD') } })

    expect(
      await env.DB_SHARD_1.prepare('SELECT name FROM core_units WHERE id = ? AND tenant_id = ?')
        .bind(company.id, company.id)
        .first(),
    ).toEqual({ name: name.normalize('NFC') })
  })

  it.fails('@id:companies-455-2 replaying the same request duplicates nothing in either database', async () => {
    const { token } = await newSession()
    const key = crypto.randomUUID()
    const body = { slug: newSlug() }
    const company = await create(token, { body, key })

    const again = await post(token, { body: { ...valid, ...body }, key })

    expect(again.status).toBe(201)
    expect(await again.json()).toEqual(company)
    expect(await counts(company.id)).toEqual(ONE_OF_EACH)
  })

  it.fails('@id:companies-455-2 the same request twice at once leaves one row of each', async () => {
    const { token } = await newSession()
    const key = crypto.randomUUID()
    const body = { ...valid, slug: newSlug() }

    const answers = await Promise.all([post(token, { body, key }), post(token, { body, key })])

    expect(answers.map((answer) => answer.status)).toEqual([201, 201])
    const [first] = await Promise.all(answers.map((answer) => answer.json<Company>()))
    expect(await counts(first?.id ?? '')).toEqual(ONE_OF_EACH)
  })

  it.fails('@id:companies-455-2 a company whose shard part was lost, member included, is completed once', async () => {
    const { token, userId } = await newSession()
    const key = crypto.randomUUID()
    const body = { slug: newSlug() }
    const company = await create(token, { body, key })
    const [index] = (await indexRows(company.id)).results
    await env.DB_SHARD_1.batch(
      ['core_assignments', 'core_company_profiles', 'core_members', 'core_units'].map((table) =>
        env.DB_SHARD_1.prepare(`DELETE FROM ${table} WHERE tenant_id = ?`).bind(company.id),
      ),
    )

    const again = await post(token, { body: { ...valid, ...body }, key })

    expect(again.status).toBe(201)
    expect(await counts(company.id)).toEqual(ONE_OF_EACH)
    expect((await shardMembers(company.id)).results).toMatchObject([
      { id: index?.id, user_id: userId, status: 'active' },
    ])
    expect(await (await context(token, body.slug)).json()).toMatchObject({ role: 'owner' })
  })
})

describe('POST /api/companies gives the company its code', () => {
  type Created = Company & { altKey: unknown }

  async function createWithCode(token: string, { body = {}, key = crypto.randomUUID() } = {}) {
    const response = await post(token, { body: { ...valid, slug: newSlug(), ...body }, key })
    expect(response.status).toBe(201)

    return response.json<Created>()
  }

  it.fails('@id:companies-455-1 the 201 answers exactly id, slug, name, url and the code, which is the stored one', async () => {
    const { token } = await newSession()
    const slug = newSlug()

    const company = await createWithCode(token, { body: { slug } })

    expect(company).toEqual({
      id: expect.any(String),
      slug,
      name: valid.name,
      url: expect.any(String),
      altKey: expect.stringMatching(ALT_KEY),
    })
    expect(await companyAltKey(company.id)).toBe(company.altKey)
  })

  it.fails('@id:companies-455-1 the context keeps its shape: the code is not in it', async () => {
    const { token } = await newSession()

    const company = await createWithCode(token)

    expect(await (await context(token, company.slug)).json()).toEqual({
      name: valid.name,
      slug: company.slug,
      role: 'owner',
      defaultLanguage: valid.defaultLanguage,
    })
    expect(company.altKey).toMatch(ALT_KEY)
  })

  it.fails('@id:companies-455-1 two companies get different codes, which are not the code of their owner', async () => {
    const { token } = await newSession()

    const [first, second] = [await createWithCode(token), await createWithCode(token)]

    expect(first.altKey).toMatch(ALT_KEY)
    expect(second.altKey).toMatch(ALT_KEY)
    expect(first.altKey).not.toBe(second.altKey)
    expect([await companyAltKey(first.id), await companyAltKey(second.id)]).toEqual([
      first.altKey,
      second.altKey,
    ])
    const owner = await (await me(token)).json<Me>()
    expect([first.altKey, second.altKey]).not.toContain(owner.altKey)
  })

  it.fails('@id:companies-455-1 changing the slug later does not change the code', async () => {
    const { token } = await newSession()
    const company = await createWithCode(token)

    await env.DB_GLOBAL.prepare('UPDATE core_companies SET slug = ? WHERE id = ?')
      .bind(newSlug('renamed'), company.id)
      .run()

    expect(company.altKey).toMatch(ALT_KEY)
    expect(await companyAltKey(company.id)).toBe(company.altKey)
  })

  it.fails('@id:companies-455-1 replaying the same request answers the same body, code included, and keeps it', async () => {
    const { token } = await newSession()
    const key = crypto.randomUUID()
    const body = { slug: newSlug() }
    const company = await createWithCode(token, { body, key })

    const again = await post(token, { body: { ...valid, ...body }, key })

    expect(again.status).toBe(201)
    expect(await again.json()).toEqual(company)
    expect(company.altKey).toMatch(ALT_KEY)
    expect(await companyAltKey(company.id)).toBe(company.altKey)
  })

  it.fails('@id:companies-455-1 completing a half-created company answers the code it was given', async () => {
    const { token } = await newSession()
    const key = crypto.randomUUID()
    const body = { slug: newSlug() }
    const company = await createWithCode(token, { body, key })
    await env.DB_SHARD_1.batch(
      ['core_assignments', 'core_company_profiles', 'core_members', 'core_units'].map((table) =>
        env.DB_SHARD_1.prepare(`DELETE FROM ${table} WHERE tenant_id = ?`).bind(company.id),
      ),
    )

    const again = await post(token, { body: { ...valid, ...body }, key })

    expect(await again.json()).toEqual(company)
    expect(company.altKey).toMatch(ALT_KEY)
  })
})
