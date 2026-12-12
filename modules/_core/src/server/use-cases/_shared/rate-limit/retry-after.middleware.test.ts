import { Hono } from 'hono'
import { afterEach, expect, it, vi } from 'vitest'
import type { ParsedEnv } from '../env'
import type { AppEnv } from '../http/app-env'
import { retryAfter } from './retry-after.middleware'

const WINDOW_SECONDS = 900

function appAnswering(status: 200 | 429) {
  return new Hono<AppEnv>()
    .use(async (c, next) => {
      c.set('env', { RATE_LIMIT_WINDOW_SECONDS: WINDOW_SECONDS } as ParsedEnv)
      await next()
    })
    .use(retryAfter)
    .get('/x', (c) => c.text('', status))
}

afterEach(() => {
  vi.useRealTimers()
})

it('a 429 carries Retry-After: the whole seconds left in its rate-limit window', async () => {
  // 30.4 s into a 900 s window: 869.6 s left, rounded up.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-01-01T00:00:30.400Z'))

  const response = await appAnswering(429).request('/x')

  expect(response.status).toBe(429)
  expect(response.headers.get('Retry-After')).toBe('870')
})

it('a 429 at the last instant of its window still asks to wait at least one second', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-01-01T00:14:59.999Z'))

  const response = await appAnswering(429).request('/x')

  expect(response.headers.get('Retry-After')).toBe('1')
})

it('a response other than 429 carries no Retry-After', async () => {
  const response = await appAnswering(200).request('/x')

  expect(response.status).toBe(200)
  expect(response.headers.has('Retry-After')).toBe(false)
})
