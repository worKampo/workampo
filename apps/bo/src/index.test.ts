import { expect, it } from 'vitest'
import appHeaders from '../../web/public/_headers?raw'
import headers from '../public/_headers?raw'
import worker from './index'

const APP = 'https://app.test'
// Only what these paths read.
const env = {
  ENVIRONMENT: 'test',
  APP_BASE_URL: APP,
  CF_VERSION_METADATA: { id: 'v1', tag: 'sha1', timestamp: '' },
}
const get = (path: string) =>
  worker.fetch(
    new Request(`https://bo.test${path}`) as Parameters<typeof worker.fetch>[0],
    // A partial one: nothing here touches the databases.
    env as unknown as Parameters<typeof worker.fetch>[1],
    {
      waitUntil() {},
      passThroughOnException() {},
    } as unknown as ExecutionContext,
  )

it('/health tells the version without the rest of the configuration', async () => {
  const response = await get('/health')

  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({
    status: 'ok',
    sha: 'sha1',
    version: 'v1',
    environment: 'test',
  })
})

it('the help and the legal texts open in the app, and no address leads anywhere else', async () => {
  for (const [path, target] of [
    ['/docs/bo/home?lang=ca', `${APP}/docs/bo/home?lang=ca`],
    ['/docs?lang=es', `${APP}/docs?lang=es`],
    ['/legal/privacy', `${APP}/legal/privacy`],
    ['/docs//evil.test/x', `${APP}/docs//evil.test/x`],
  ]) {
    const response = await get(path ?? '')
    expect(response.status, path).toBe(302)
    expect(response.headers.get('Location'), path).toBe(target)
  }
})

it('every page is under a stricter policy than the app’s', () => {
  expect(headers).toContain("Content-Security-Policy: default-src 'none'; script-src 'self';")
  expect(appHeaders).toContain("Content-Security-Policy: default-src 'self'")
  for (const line of [
    "frame-ancestors 'none'",
    'X-Frame-Options: DENY',
    'Referrer-Policy: no-referrer',
    'Cross-Origin-Opener-Policy: same-origin',
    'X-Robots-Tag: noindex, nofollow',
  ])
    expect(headers).toContain(line)
  expect(headers).not.toContain('unsafe')
})
