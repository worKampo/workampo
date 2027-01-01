import { env } from 'cloudflare:workers'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { me } from '../../../access/access.test-support'
import {
  type Company,
  companiesOf,
  companiesWithSlug,
  context,
  expectProblem,
  newSession,
  newSlug,
  ORIGIN,
  post,
  valid,
} from './create-company.test-support'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('POST /api/companies', () => {
  it('@id:companies-90-1 creates an active company on shard-1 with me as active member and main contact', async () => {
    const { token, userId } = await newSession()
    const slug = newSlug()

    const response = await post(token, { body: { ...valid, slug } })

    expect(response.status).toBe(201)
    const company = await response.json<Company>()
    // The whole body, altKey included since ticket #455, is in create-company.databases.int.test.ts.
    expect(company).toMatchObject({
      id: expect.any(String),
      slug,
      name: valid.name,
      url: expect.any(String),
    })
    expect(new URL(company.url).pathname).toBe(`/c/${slug}/`)
    expect(
      await env.DB_GLOBAL.prepare(
        'SELECT slug, name, shard_id, status FROM core_company WHERE id = ?',
      )
        .bind(company.id)
        .first(),
    ).toEqual({ slug, name: valid.name, shard_id: 'shard-1', status: 'active' })
    expect(
      await env.DB_GLOBAL.prepare(
        'SELECT user_id, status FROM core_user_membership WHERE tenant_id = ?',
      )
        .bind(company.id)
        .all(),
    ).toMatchObject({ results: [{ user_id: userId, status: 'active' }] })
    expect(
      await env.DB_GLOBAL.prepare(
        'SELECT topic, user_id FROM core_company_contact WHERE tenant_id = ?',
      )
        .bind(company.id)
        .all(),
    ).toMatchObject({ results: [{ topic: 'main', user_id: userId }] })
  })

  it('@id:companies-90-1 writes the root unit, keyed by the company id, and my owner access on it', async () => {
    const { token } = await newSession()
    const slug = newSlug()

    const company = await (await post(token, { body: { ...valid, slug } })).json<
      Company & { altKey: string }
    >()

    expect(
      await env.DB_SHARD_1.prepare(
        'SELECT id, parent_id, name, kind, path, is_active FROM core_unit WHERE tenant_id = ?',
      )
        .bind(company.id)
        .all(),
    ).toMatchObject({
      results: [
        {
          id: company.id,
          parent_id: null,
          kind: 'company',
          path: `${company.id}/`,
          is_active: 1,
        },
      ],
    })
    const member = await env.DB_GLOBAL.prepare(
      'SELECT id FROM core_user_membership WHERE tenant_id = ?',
    )
      .bind(company.id)
      .first<{ id: string }>()
    expect(
      await env.DB_SHARD_1.prepare(
        'SELECT member_id, role_key, unit_id FROM core_member_access WHERE tenant_id = ?',
      )
        .bind(company.id)
        .all(),
    ).toMatchObject({
      results: [{ member_id: member?.id, role_key: 'owner', unit_id: company.id }],
    })
    // The root unit's name since ticket #455: create-company.databases.int.test.ts.
    expect(await (await context(token, slug)).json()).toEqual({
      name: valid.name,
      slug,
      altKey: company.altKey,
      role: 'owner',
      access: { role: 'owner', unit: null, more: 0 },
      version: 1,
      configVersion: 1,
      seesPeople: true,
      defaultLanguage: valid.defaultLanguage,
      // @id:companies-809-3: every company starts in Spain, in the zone of the peninsula.
      country: 'ES',
      timeZone: 'Europe/Madrid',
    })
  })

  it('@id:companies-90-7 keeps the chosen default language in the company profile', async () => {
    const { token } = await newSession()

    const company = await (
      await post(token, { body: { ...valid, slug: newSlug(), defaultLanguage: 'es' } })
    ).json<Company>()

    expect(
      await env.DB_SHARD_1.prepare(
        'SELECT default_language FROM core_company_config WHERE tenant_id = ?',
      )
        .bind(company.id)
        .first(),
    ).toEqual({ default_language: 'es' })
  })

  it('@id:companies-161-1 keeps the chosen default language with the creation request too', async () => {
    const { token } = await newSession()

    const company = await (
      await post(token, { body: { ...valid, slug: newSlug(), defaultLanguage: 'en' } })
    ).json<Company>()

    expect(
      await env.DB_GLOBAL.prepare(
        'SELECT default_language FROM core_company_creation_request WHERE tenant_id = ?',
      )
        .bind(company.id)
        .first(),
    ).toEqual({ default_language: 'en' })
  })

  it('@id:companies-90-1 keeps a long unicode name as sent, in NFC', async () => {
    const { token } = await newSession()
    const name = `Coöperativa Ñandú 日本 ${'é'.repeat(60)}`.slice(0, 80)

    const company = await (
      await post(token, {
        body: { ...valid, name: `  ${name.normalize('NFD')}  `, slug: newSlug() },
      })
    ).json<Company>()

    expect(company.name).toBe(name.normalize('NFC'))
  })

  it('@id:companies-90-8 an account without a name keeps the one sent', async () => {
    const { token } = await newSession()
    expect(await (await me(token)).json()).toMatchObject({ name: null })

    await post(token, { body: { ...valid, slug: newSlug(), userName: 'Ana' } })

    expect(await (await me(token)).json()).toMatchObject({ name: 'Ana' })
  })

  it('@id:companies-90-8 an account without a name cannot create a company without sending one', async () => {
    const { token, userId } = await newSession()
    const slug = newSlug()
    const { userName: _, ...withoutName } = valid

    await expectProblem(await post(token, { body: { ...withoutName, slug } }), {
      status: 400,
      code: 'companies.user_name_required',
    })
    expect(await companiesWithSlug(slug)).toBe(0)
    expect(await companiesOf(userId)).toBe(0)
  })

  it('@id:companies-90-9 an account that has a name keeps it, whatever is sent', async () => {
    const { token, userId } = await newSession()
    await env.DB_GLOBAL.prepare("UPDATE core_user SET name = 'Ana' WHERE id = ?").bind(userId).run()

    const withName = await post(token, { body: { ...valid, slug: newSlug(), userName: 'Otra' } })
    const { userName: _, ...withoutName } = valid
    const withoutIt = await post(token, { body: { ...withoutName, slug: newSlug() } })

    expect(withName.status).toBe(201)
    expect(withoutIt.status).toBe(201)
    expect(await (await me(token)).json()).toMatchObject({ name: 'Ana' })
  })

  it('@id:companies-90-3 a slug another company has answers 409 and writes nothing', async () => {
    const slug = newSlug('clinica-norte')
    await post((await newSession()).token, { body: { ...valid, slug } })
    const { token, userId } = await newSession()

    await expectProblem(await post(token, { body: { ...valid, slug } }), {
      status: 409,
      code: 'companies.slug_taken',
    })
    expect(await companiesWithSlug(slug)).toBe(1)
    expect(await companiesOf(userId)).toBe(0)
  })

  it('@id:companies-90-3 the slug of a company being deleted stays taken', async () => {
    const slug = newSlug()
    await post((await newSession()).token, { body: { ...valid, slug } })
    await env.DB_GLOBAL.prepare("UPDATE core_company SET status = 'deleting' WHERE slug = ?")
      .bind(slug)
      .run()

    await expectProblem(await post((await newSession()).token, { body: { ...valid, slug } }), {
      status: 409,
      code: 'companies.slug_taken',
    })
  })

  it('@id:companies-90-4 a reserved slug answers 400 reserved_slug and writes nothing', async () => {
    const { token, userId } = await newSession()

    await expectProblem(await post(token, { body: { ...valid, slug: 'api' } }), {
      status: 400,
      code: 'companies.reserved_slug',
    })
    expect(await companiesOf(userId)).toBe(0)
  })

  it('@id:companies-90-5 an invalid slug answers 400 invalid_slug and writes nothing', async () => {
    const { token, userId } = await newSession()

    for (const slug of ['ab', 'mi--empresa', '-norte', 'norte-stg', 'Norte', 'a'.repeat(41)])
      await expectProblem(await post(token, { body: { ...valid, slug } }), {
        status: 400,
        code: 'companies.invalid_slug',
      })
    expect(await companiesOf(userId)).toBe(0)
  })

  it('@id:companies-90-1 refuses fields the client may not set, a bad name or language, and writes nothing', async () => {
    const { token, userId } = await newSession()
    const slug = newSlug()

    for (const body of [
      { ...valid, slug, status: 'trialing' },
      { ...valid, slug, shardId: 'shard-2' },
      { ...valid, slug, role: 'owner' },
      { ...valid, slug, id: '01940000-0000-7000-8000-000000000001' },
      { ...valid, slug, name: 'North‮wind' },
      { ...valid, slug, name: 'North\u0000wind' },
      { ...valid, slug, name: 'a'.repeat(81) },
      { ...valid, slug, name: '   ' },
      { ...valid, slug, userName: 'A⁦na' },
      { ...valid, slug, defaultLanguage: 'fr' },
      { ...valid, slug, name: null },
      [],
      null,
    ])
      await expectProblem(await post(token, { body: body }), {
        status: 400,
        code: 'companies.invalid_request',
      })
    expect(await companiesWithSlug(slug)).toBe(0)
    expect(await companiesOf(userId)).toBe(0)
  })

  it('@id:companies-90-11 a missing or malformed Idempotency-Key answers 400 and writes nothing', async () => {
    const { token, userId } = await newSession()
    const slug = newSlug()

    for (const key of [
      null,
      '',
      'abc',
      `${crypto.randomUUID()}x`,
      'not-a-uuid-at-all-0000000000000000',
    ])
      await expectProblem(await post(token, { body: { ...valid, slug }, key }), {
        status: 400,
        code: 'companies.invalid_request',
      })
    expect(await companiesWithSlug(slug)).toBe(0)
    expect(await companiesOf(userId)).toBe(0)
  })

  it('@id:companies-90-1 a cross-site text/plain post is refused with 403 and writes nothing', async () => {
    const { token } = await newSession()
    const slug = newSlug()

    const response = await post(token, {
      body: JSON.stringify({ ...valid, slug }),
      headers: { 'Content-Type': 'text/plain', Origin: 'https://evil.test' },
    })

    expect(response.status).toBe(403)
    expect(await companiesWithSlug(slug)).toBe(0)
  })

  it('@id:companies-90-1 accepts only a JSON body', async () => {
    const { token } = await newSession()
    const slug = newSlug()

    const response = await post(token, {
      body: JSON.stringify({ ...valid, slug }),
      headers: { 'Content-Type': 'text/plain', Origin: ORIGIN },
    })

    expect([400, 415]).toContain(response.status)
    expect(await companiesWithSlug(slug)).toBe(0)
  })

  it('@id:companies-90-12 without a session answers 401 and writes nothing', async () => {
    const slug = newSlug()

    await expectProblem(await post(undefined, { body: { ...valid, slug } }), {
      status: 401,
      code: 'access.unauthenticated',
    })
    expect(await companiesWithSlug(slug)).toBe(0)
  })

  it('@id:companies-90-1 logs neither the request body nor the names', async () => {
    const logs = [
      vi.spyOn(console, 'log').mockImplementation(() => {}),
      vi.spyOn(console, 'info').mockImplementation(() => {}),
      vi.spyOn(console, 'warn').mockImplementation(() => {}),
      vi.spyOn(console, 'error').mockImplementation(() => {}),
    ]
    const { token } = await newSession()
    const name = `Secret Name ${crypto.randomUUID()}`

    const response = await post(token, {
      body: {
        ...valid,
        name,
        userName: 'Secret Person',
        slug: newSlug(),
      },
    })

    expect(response.status).toBe(201)
    const written = JSON.stringify(logs.flatMap((log) => log.mock.calls))
    expect(written).not.toContain(name)
    expect(written).not.toContain('Secret Person')
  })
})
