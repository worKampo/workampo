import { env } from 'cloudflare:workers'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { racingGlobalDb } from '../../../../db/racing-db.test-support'
import { type Company, newSession, newSlug, valid } from './create-company.test-support'

// Ticket #455, E5: a company's code is unique among companies; one another company holds is drawn again.
// The seam is the domain rule `newAltKey` of `#domain/_shared/alt-key/alt-key` (T4), which company creation
// calls: here it answers the codes a test scripts, then falls back to the real rule. Requests go through
// `app.request` (`bindings`), on an app built from modules imported afresh, so they see the mock.
type AltKeyModule = typeof import('#domain/_shared/alt-key/alt-key')

const draws = vi.hoisted(() => ({ scripted: [] as string[], count: 0 }))

vi.mock('#domain/_shared/alt-key/alt-key', async (original) => {
  const real = await original<AltKeyModule>()

  return {
    ...real,
    newAltKey: (randomInt?: (max: number) => number) => {
      draws.count++
      return draws.scripted.shift() ?? real.newAltKey(randomInt)
    },
  }
})

// The Worker behind `cloudflare:workers` is loaded before this mock, with the real rule, and the support
// file's static imports share its modules: `post` is imported afresh after `vi.resetModules()`, so the
// app it builds calls the mock.
let post: typeof import('./create-company.test-support').post

beforeAll(async () => {
  vi.resetModules()
  ;({ post } = await import('./create-company.test-support'))
})

afterEach(() => {
  draws.scripted.length = 0
  draws.count = 0
})

const ALT_KEY = /^[BCDFGHJKLMNPRSTVWXYZ]{3}-[0-9]{4}$/

// A code of the format that no other company is expected to hold: one in 8·10⁷, drawn by the real rule,
// not the mock above.
const { newAltKey: realNewAltKey } = await vi.importActual<AltKeyModule>(
  '#domain/_shared/alt-key/alt-key',
)
const freeCode = () => realNewAltKey()

async function create(token: string) {
  const response = await post(token, { body: { ...valid, slug: newSlug() }, bindings: env })
  expect(response.status).toBe(201)

  return response.json<Company & { altKey: unknown }>()
}

const companyAltKey = async (tenantId: string) =>
  (
    await env.DB_GLOBAL.prepare('SELECT alt_key FROM core_company WHERE id = ?')
      .bind(tenantId)
      .first<{ alt_key: string | null }>()
  )?.alt_key

describe('POST /api/companies, the code of a new company', () => {
  it('@id:companies-455-1 a new company gets the code the rule draws', async () => {
    const { token } = await newSession()
    const code = freeCode()
    draws.scripted.push(code)
    draws.count = 0

    const company = await create(token)

    expect(company.altKey).toBe(code)
    expect(await companyAltKey(company.id)).toBe(code)
    expect(draws.count).toBe(1)
  })

  it('@id:companies-455-1 a code another company holds is drawn again, and the new company gets another one', async () => {
    const { token } = await newSession()
    const holder = await create(token)
    const taken = holder.altKey
    expect(taken).toMatch(ALT_KEY)
    expect(await companyAltKey(holder.id)).toBe(taken)
    const free = freeCode()
    draws.scripted.push(String(taken), free)
    draws.count = 0

    const company = await create(token)

    expect(draws.count).toBe(2)
    expect(company.altKey).toBe(free)
    expect(await companyAltKey(company.id)).toBe(free)
    expect(await companyAltKey(holder.id)).toBe(taken)
  })

  it('@id:companies-455-1 a code another company takes at the same moment is refused by the database, and the new company gets another one', async () => {
    const { token } = await newSession()
    const holder = await create(token)
    const [stolen, free] = [freeCode(), freeCode()]
    draws.scripted.push(stolen, free)
    draws.count = 0
    const steal = () =>
      env.DB_GLOBAL.prepare('UPDATE core_company SET alt_key = ? WHERE id = ?')
        .bind(stolen, holder.id)
        .run()

    const response = await post(token, {
      body: { ...valid, slug: newSlug() },
      bindings: {
        ...env,
        DB_GLOBAL: racingGlobalDb({ isTime: () => draws.count > 0, write: steal }),
      },
    })

    expect(response.status).toBe(201)
    expect(draws.count).toBe(2)
    expect(await response.json()).toMatchObject({ altKey: free })
    expect(await companyAltKey(holder.id)).toBe(stolen)
  })

  it('@id:companies-455-1 the database refuses a second company with the same code', async () => {
    const { token } = await newSession()
    const [first, second] = [await create(token), await create(token)]

    await expect(
      env.DB_GLOBAL.prepare('UPDATE core_company SET alt_key = ? WHERE id = ?')
        .bind(first.altKey, second.id)
        .run(),
    ).rejects.toThrow(/UNIQUE constraint failed: core_company\.alt_key/)
  })

  it('@id:companies-455-1 replaying a request keeps the code it gave', async () => {
    const { token } = await newSession()
    const key = crypto.randomUUID()
    const body = { ...valid, slug: newSlug() }
    const first = await post(token, { body, key, bindings: env })
    const company = await first.json<Company & { altKey: unknown }>()
    draws.scripted.push(freeCode())

    const again = await post(token, { body, key, bindings: env })

    expect(company.altKey).toMatch(ALT_KEY)
    expect(await again.json()).toEqual(company)
    expect(await companyAltKey(company.id)).toBe(company.altKey)
  })
})
