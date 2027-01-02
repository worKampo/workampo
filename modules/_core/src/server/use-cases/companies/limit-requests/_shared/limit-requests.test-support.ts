import { exports } from 'cloudflare:workers'
import { newIp } from '@workampo/server/testing/api-requests'
import { expect } from 'vitest'
import { coreLimits } from '#module'
import { changeLimitTo } from '../../../_shared/read-limit/read-limit.test-support'
import { ORIGIN } from '../../creation/create-company/create-company.test-support'
import { ownCompany, type Person } from '../../units/units.test-support'

// Ticket #829: asking for a higher limit as the app does.

export const PEOPLE = coreLimits['core.max-people'].key
export const PLACES = coreLimits['core.max-places'].key
export const OWNED = coreLimits['core.max-owned'].key

type Ask = { key: string; asked: unknown; purpose?: string }
type Limit = { used: number; max: number | null; request: object | null }

// What `token` asks for: in the company with that `slug`, or for themselves without one.
export function requestsOf({ token }: Pick<Person, 'token'>, slug?: string) {
  const call = (path: string, init: { body?: unknown; id?: string } = {}) =>
    exports.default.fetch(`${ORIGIN}/api${path}`, {
      method: init.body === undefined ? 'GET' : 'POST',
      headers: {
        'CF-Connecting-IP': newIp(),
        Cookie: `__Host-session=${token}`,
        ...(init.id !== undefined && { 'Idempotency-Key': init.id }),
        ...(init.body !== undefined && { 'Content-Type': 'application/json' }),
      },
      ...(init.body !== undefined && { body: JSON.stringify(init.body) }),
    })
  const inCompany = slug === undefined ? '' : `/t/${slug}`
  const ask = (body: Ask, id: string = crypto.randomUUID()) =>
    call(`${inCompany}/requests`, { body, id })
  const limit = async (path: string) => {
    const response = await call(path)
    expect(response.status).toBe(200)

    return response.json<Limit>()
  }

  return {
    ask,
    asked: async (body: Ask) => expect((await ask(body)).status).toBe(201),
    places: () => limit(`${inCompany}/units/limit`),
    owned: () => limit('/companies/limit'),
    people: async () => {
      const response = await call(`${inCompany}/invitations/limit`)

      return (await response.json<{ people: Limit }>()).people
    },
  }
}

// «Sol Bakery», which may have three places.
export async function solBakery() {
  const { owner, company } = await ownCompany('Sol Bakery')
  await changeLimitTo(3, { key: PLACES, tenantId: company.id })

  return { owner, company, api: requestsOf(owner, company.slug) }
}
