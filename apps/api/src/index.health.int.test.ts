import { env, exports } from 'cloudflare:workers'
import { afterEach, expect, it, vi } from 'vitest'
import { app } from './index'

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

it('answers /health with status, sha, version and environment', async () => {
  const response = await exports.default.fetch('https://app.test/health')

  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({
    status: 'ok',
    sha: 'local',
    version: expect.any(String),
    environment: 'local',
  })
})

it('answers /health with the deployed environment', async () => {
  for (const environment of ['stg', 'prod'] as const) {
    const response = await app.request('/health', {}, { ...env, ENVIRONMENT: environment })

    expect(await response.json()).toMatchObject({ environment })
  }
})

it('answers /health with GIT_SHA when the version has no tag', async () => {
  const response = await app.request(
    '/health',
    {},
    { ...env, CF_VERSION_METADATA: { ...env.CF_VERSION_METADATA, tag: '' }, GIT_SHA: 'abc1234' },
  )

  expect(await response.json()).toMatchObject({ sha: 'abc1234' })
})

it('answers 404 on /__debug/error without ENABLE_DEBUG_ERROR', async () => {
  const response = await exports.default.fetch('https://app.test/__debug/error')

  expect(response.status).toBe(404)
})

it('throws on /__debug/error with ENABLE_DEBUG_ERROR', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})

  const response = await app.request('/__debug/error', {}, { ...env, ENABLE_DEBUG_ERROR: 'true' })

  expect(response.status).toBe(500)
})
