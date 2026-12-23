import { Hono } from 'hono'
import { expect, it } from 'vitest'
import type { AppEnv } from '../../env/env.app-env'
import { requestIdOf } from './request-id'

// Ticket #75: what groups the entries of the history written by one request.
const RAY = '9f0c1d2e3a4b5c6d-MAD'

async function idsOf(headers: Record<string, string> = {}) {
  const app = new Hono<AppEnv>().get('/', (c) => c.json([requestIdOf(c), requestIdOf(c)]))

  return (await app.request('/', { headers })).json<[string, string]>()
}

it('is the ray id Cloudflare gave the request', async () => {
  expect(await idsOf({ 'CF-Ray': RAY })).toEqual([RAY, RAY])
})

it('without a ray id, or with something else in its header, is one id per request', async () => {
  const values = [undefined, '', `${RAY}x`, RAY.toLowerCase(), `x","actor":"${RAY}`]
  const ids: string[] = []
  for (const value of values) {
    const [first, second] = await idsOf(value === undefined ? {} : { 'CF-Ray': value })
    expect(second).toBe(first)
    expect(first).toMatch(/^[0-9a-f-]{36}$/)
    ids.push(first)
  }

  expect(new Set(ids).size).toBe(values.length)
})
