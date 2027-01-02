import { env, exports } from 'cloudflare:workers'
import { newIp } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { coreLimits } from '#module'
import { changeLimitTo } from '../../../_shared/read-limit/read-limit.test-support'
import { addMember, ownCompany } from '../../units/units.test-support'
import {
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

// Ticket #827: the companies a person may own.

const key = coreLimits['core.max-owned'].key
const FULL = { status: 409, code: 'companies.owned_limit' }

// Someone who owns `owned` companies, and may own `max`.
async function owner({ owned, max }: { owned: number; max: number | null }) {
  const session = await newSession()
  const slugs = []
  for (let n = 0; n < owned; n++) {
    const slug = newSlug()
    expect((await post(session.token, { body: { ...valid, slug } })).status).toBe(201)
    slugs.push(slug)
  }
  await changeLimitTo(max, { key, userId: session.userId })

  return { ...session, slugs }
}

async function usageOf(token: string) {
  const response = await exports.default.fetch(`${ORIGIN}/api/companies/limit`, {
    headers: { 'CF-Connecting-IP': newIp(), Cookie: `__Host-session=${token}` },
  })

  return response.json()
}

describe('the companies a person may own', () => {
  it('@id:companies-827-4 at the limit no other is created, and they still enter theirs', async () => {
    const { token, userId, slugs } = await owner({ owned: 2, max: 2 })
    expect(await usageOf(token)).toMatchObject({ used: 2, max: 2 })
    const slug = newSlug()

    await expectProblem(await post(token, { body: { ...valid, slug } }), FULL)

    expect(await companiesWithSlug(slug)).toBe(0)
    expect(await companiesOf(userId)).toBe(2)
    for (const mine of slugs) expect((await context(token, mine)).status).toBe(200)
  })

  it('being in the company of someone else does not count, whatever the role', async () => {
    const { company } = await ownCompany()
    const admin = await addMember(company, { roles: [{ role: 'admin' }] })
    await changeLimitTo(1, { key, userId: admin.userId })

    expect(await usageOf(admin.token)).toMatchObject({ used: 0, max: 1 })
    expect((await post(admin.token, { body: { ...valid, slug: newSlug() } })).status).toBe(201)
    expect(await usageOf(admin.token)).toMatchObject({ used: 1, max: 1 })
  })

  it('a company being deleted no longer counts', async () => {
    const { token, slugs } = await owner({ owned: 1, max: 1 })
    await env.DB_GLOBAL.prepare("UPDATE core_company SET status = 'deleting' WHERE slug = ?")
      .bind(slugs[0])
      .run()

    expect(await usageOf(token)).toMatchObject({ used: 0, max: 1 })
    expect((await post(token, { body: { ...valid, slug: newSlug() } })).status).toBe(201)
  })

  it('with no limit, another always fits', async () => {
    const { token } = await owner({ owned: 1, max: null })

    expect((await post(token, { body: { ...valid, slug: newSlug() } })).status).toBe(201)
    expect(await usageOf(token)).toMatchObject({ used: 2, max: null })
  })

  it('@id:companies-90-11 the same request again gives its company though it was the last one', async () => {
    const { token } = await owner({ owned: 0, max: 1 })
    const request = { body: { ...valid, slug: newSlug() }, key: crypto.randomUUID() }

    const answers = await Promise.all([post(token, request), post(token, request)])
    const later = await post(token, request)

    expect([...answers, later].map(({ status }) => status)).toEqual([201, 201, 201])
    expect(await usageOf(token)).toMatchObject({ used: 1, max: 1 })
  })
})
