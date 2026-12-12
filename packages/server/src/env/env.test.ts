import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import { type PlatformBindings, parsedEnv, parsePlatformEnv } from './env'

const BUILD_DATE = '2026-06-01T10:00:00Z'
const bindings = (vars: Record<string, string>) => vars as unknown as PlatformBindings

describe('parsePlatformEnv', () => {
  it('keeps the version variables and the debug switch, and leaves out a module variable', () => {
    const env = parsePlatformEnv(
      bindings({
        APP_VERSION: 'abc123',
        APP_BUILD_DATE: BUILD_DATE,
        MIN_CLIENT_VERSION: BUILD_DATE,
        ENABLE_DEBUG_ERROR: 'true',
        RATE_LIMIT_WINDOW_SECONDS: '900',
      }),
    )

    expect(env).toEqual({
      APP_VERSION: 'abc123',
      APP_BUILD_DATE: BUILD_DATE,
      MIN_CLIENT_VERSION: BUILD_DATE,
      ENABLE_DEBUG_ERROR: 'true',
    })
  })

  it('needs none of its variables', () => {
    expect(parsePlatformEnv(bindings({}))).toEqual({})
  })

  it('rejects a version or a date that is not one', () => {
    for (const vars of [
      { APP_VERSION: 'a b' },
      { APP_BUILD_DATE: 'tomorrow' },
      { MIN_CLIENT_VERSION: '<b>' },
    ])
      expect(() => parsePlatformEnv(bindings(vars))).toThrow()
  })
})

describe('parsedEnv', () => {
  type ModuleBindings = { GREETING?: string }
  const parseModuleEnv = (vars: ModuleBindings) => {
    if (!vars.GREETING) throw new Error('GREETING is required')

    return { GREETING: vars.GREETING }
  }
  const app = new Hono()
    .use(parsedEnv(parseModuleEnv))
    .get('/env', (c) => c.json(c.var.env))
    .onError(() => new Response(null, { status: 500 }))

  it("sets the platform's variables and the module's in c.var.env", async () => {
    const response = await app.request('/env', {}, { APP_VERSION: 'abc123', GREETING: 'hola' })

    expect(await response.json()).toEqual({ APP_VERSION: 'abc123', GREETING: 'hola' })
  })

  it("fails the request when the module's variables do not parse", async () => {
    const response = await app.request('/env', {}, { APP_VERSION: 'abc123' })

    expect(response.status).toBe(500)
  })
})
