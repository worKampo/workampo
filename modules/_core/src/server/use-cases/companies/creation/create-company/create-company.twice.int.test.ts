import { env } from 'cloudflare:workers'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  type Company,
  companiesOf,
  companiesWithSlug,
  context,
  count,
  expectProblem,
  newSession,
  newSlug,
  post,
  shardRows,
  valid,
} from './create-company.test-support'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('POST /api/companies when the same slug or request arrives twice', () => {
  it('@id:companies-90-10 two people sending the same slug at once leave one company, one member and one contact', async () => {
    const [ana, bea] = await Promise.all([newSession(), newSession()])
    const slug = newSlug('sol')

    const answers = await Promise.all([
      post(ana.token, { body: { ...valid, slug } }),
      post(bea.token, { body: { ...valid, slug } }),
    ])

    expect(answers.map((a) => a.status).sort()).toEqual([201, 409])
    const loser = answers.find((a) => a.status === 409)
    if (loser) await expectProblem(loser, { status: 409, code: 'companies.slug_taken' })
    const company = await env.DB_GLOBAL.prepare('SELECT id FROM core_companies WHERE slug = ?')
      .bind(slug)
      .first<{ id: string }>()
    expect(await companiesWithSlug(slug)).toBe(1)
    expect(await count('core_members', ['tenant_id', company?.id])).toBe(1)
    expect(await count('core_company_contacts', ['tenant_id', company?.id])).toBe(1)
  })

  it('@id:companies-90-11 a half-created company is completed once by the same request', async () => {
    const { token } = await newSession()
    const key = crypto.randomUUID()
    const body = { ...valid, slug: newSlug() }
    const first = await (await post(token, { body: body, key })).json<Company>()
    // The shard batch never landed: only the global rows stay.
    await env.DB_SHARD_1.batch([
      env.DB_SHARD_1.prepare('DELETE FROM core_assignments WHERE tenant_id = ?').bind(first.id),
      env.DB_SHARD_1.prepare('DELETE FROM core_company_profiles WHERE tenant_id = ?').bind(
        first.id,
      ),
      env.DB_SHARD_1.prepare('DELETE FROM core_units WHERE tenant_id = ?').bind(first.id),
    ])
    expect(await shardRows(first.id)).toEqual({ units: 0, assignments: 0, profiles: 0 })

    const again = await post(token, { body: body, key })

    expect(again.status).toBe(201)
    expect(await again.json()).toEqual(first)
    expect(await shardRows(first.id)).toEqual({ units: 1, assignments: 1, profiles: 1 })
    expect(await companiesWithSlug(body.slug)).toBe(1)
    expect(await (await context(token, body.slug)).json()).toMatchObject({ role: 'owner' })
  })

  it('@id:companies-90-11 replaying a complete request returns the same company and writes nothing more', async () => {
    const { token, userId } = await newSession()
    const key = crypto.randomUUID()
    const body = { ...valid, slug: newSlug() }
    const first = await (await post(token, { body: body, key })).json<Company>()

    const again = await post(token, { body: body, key })

    expect(again.status).toBe(201)
    expect(await again.json()).toEqual(first)
    expect(await shardRows(first.id)).toEqual({ units: 1, assignments: 1, profiles: 1 })
    expect(await companiesOf(userId)).toBe(1)
  })

  it('@id:companies-90-11 a replay never brings back shard rows removed since', async () => {
    const { token } = await newSession()
    const key = crypto.randomUUID()
    const body = { ...valid, slug: newSlug() }
    const first = await (await post(token, { body: body, key })).json<Company>()
    await env.DB_SHARD_1.prepare('DELETE FROM core_assignments WHERE tenant_id = ?')
      .bind(first.id)
      .run()

    const again = await post(token, { body: body, key })

    expect(again.status).toBe(201)
    expect(await again.json()).toEqual(first)
    expect(await shardRows(first.id)).toEqual({ units: 1, assignments: 0, profiles: 1 })
  })

  it('@id:companies-90-11 the same request sent twice at once creates one company and answers it to both', async () => {
    const { token, userId } = await newSession()
    const key = crypto.randomUUID()
    const body = { ...valid, slug: newSlug() }

    const answers = await Promise.all([
      post(token, { body: body, key }),
      post(token, { body: body, key }),
    ])

    expect(answers.map((a) => a.status)).toEqual([201, 201])
    const [a, b] = await Promise.all(answers.map((answer) => answer.json<Company>()))
    expect(a).toEqual(b)
    expect(await companiesOf(userId)).toBe(1)
    expect(await shardRows(a?.id ?? '')).toEqual({ units: 1, assignments: 1, profiles: 1 })
  })

  it('@id:companies-90-11 the same key with another body answers 422 and writes nothing', async () => {
    const { token, userId } = await newSession()
    const key = crypto.randomUUID()
    await post(token, { body: { ...valid, slug: newSlug() }, key })
    const other = newSlug('otra')

    await expectProblem(await post(token, { body: { ...valid, slug: other }, key }), {
      status: 422,
      code: 'companies.idempotency_mismatch',
    })
    expect(await companiesWithSlug(other)).toBe(0)
    expect(await companiesOf(userId)).toBe(1)
  })

  it("@id:companies-90-11 another person's key never returns their company", async () => {
    const ana = await newSession()
    const key = crypto.randomUUID()
    const body = { ...valid, slug: newSlug() }
    await post(ana.token, { body: body, key })
    const bea = await newSession()

    const sameBody = await post(bea.token, { body: body, key })
    const otherBody = await post(bea.token, { body: { ...valid, slug: newSlug('bea') }, key })

    await expectProblem(sameBody, { status: 409, code: 'companies.slug_taken' })
    expect(otherBody.status).toBe(201)
    expect(await companiesOf(ana.userId)).toBe(1)
    expect(await companiesOf(bea.userId)).toBe(1)
  })
})
