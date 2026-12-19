import { env } from 'cloudflare:workers'
import { newIp } from '@workampo/server/testing/api-requests'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  companiesOf,
  companiesWithSlug,
  newSession,
  newSlug,
  post,
  valid,
} from './create-company.test-support'

// Names the company-create thresholds take in env.ts (config task of ticket 90).
const USER_LIMIT = 'RATE_LIMIT_COMPANY_CREATES_PER_USER'
const IP_LIMIT = 'RATE_LIMIT_COMPANY_CREATES_PER_IP'

// The counters are per fixed window: under a loaded suite the two posts of a test could fall on
// both sides of a window's end and both pass. Date is pinned mid-window, near the real time so
// the session just created is still valid.
beforeEach(() => {
  const windowMs = Number(env.RATE_LIMIT_WINDOW_SECONDS) * 1000
  const now = Date.now()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(Math.floor(now / windowMs) * windowMs + windowMs / 2)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('POST /api/companies over the rate limit', () => {
  it('@id:companies-90-1 over the per-user threshold answers 429 and writes nothing', async () => {
    const { token, userId } = await newSession()
    const bindings = Object.assign({}, env, { [USER_LIMIT]: '1', [IP_LIMIT]: '1000' })
    const slug = newSlug()

    expect((await post(token, { body: { ...valid, slug: newSlug() }, bindings })).status).toBe(201)
    const over = await post(token, { body: { ...valid, slug }, bindings })

    expect(over.status).toBe(429)
    expect(await companiesWithSlug(slug)).toBe(0)
    expect(await companiesOf(userId)).toBe(1)
  })

  it('@id:companies-90-1 over the per-IP threshold answers 429 to anyone from that IP', async () => {
    const ip = newIp()
    const bindings = Object.assign({}, env, { [USER_LIMIT]: '1000', [IP_LIMIT]: '1' })
    const slug = newSlug()
    const bea = await newSession()

    expect(
      (
        await post((await newSession()).token, {
          body: { ...valid, slug: newSlug() },
          ip,
          bindings,
        })
      ).status,
    ).toBe(201)
    const over = await post(bea.token, { body: { ...valid, slug }, ip, bindings })

    expect(over.status).toBe(429)
    expect(await companiesWithSlug(slug)).toBe(0)
    expect(await companiesOf(bea.userId)).toBe(0)
  })

  it('@id:companies-90-11 a replay that returns the existing company does not count', async () => {
    const { token } = await newSession()
    const bindings = Object.assign({}, env, { [USER_LIMIT]: '1', [IP_LIMIT]: '1000' })
    const key = crypto.randomUUID()
    const body = { ...valid, slug: newSlug() }

    expect((await post(token, { body: body, key, bindings })).status).toBe(201)
    const replays = [
      await post(token, { body: body, key, bindings }),
      await post(token, { body: body, key, bindings }),
    ]

    expect(replays.map((r) => r.status)).toEqual([201, 201])
  })
})
