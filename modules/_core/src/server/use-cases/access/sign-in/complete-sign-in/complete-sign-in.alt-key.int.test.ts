import { env } from 'cloudflare:workers'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { VerifiedIdentity } from '#domain/_shared/identity'
import { racingGlobalDb } from '../../../../db/racing-db.test-support'

// Ticket #455, E3: a code another account holds is drawn again. The seam is the domain rule
// `newAltKey` of `#domain/_shared/alt-key/alt-key`, which account creation calls: here it answers the codes a
// test scripts, then falls back to the real rule.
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

// The Worker behind `cloudflare:workers` is loaded before this mock, with the real rule: the sign-in is
// imported afresh after `vi.resetModules()`, so it calls the mock.
let completeSignIn: typeof import('./complete-sign-in.logic').completeSignIn

beforeAll(async () => {
  vi.resetModules()
  ;({ completeSignIn } = await import('./complete-sign-in.logic'))
})

afterEach(() => {
  draws.scripted.length = 0
  draws.count = 0
})

const ALT_KEY = /^[BCDFGHJKLMNPRSTVWXYZ]{3}-[0-9]{4}$/

function newIdentity(): VerifiedIdentity {
  const id = crypto.randomUUID()

  return {
    provider: 'workos',
    subject: `user_${id}`,
    email: `new-${id}@example.com`,
    isEmailVerified: true,
  }
}

async function altKeyOf(userId: string) {
  const row = await env.DB_GLOBAL.prepare('SELECT alt_key FROM core_user WHERE id = ?')
    .bind(userId)
    .first<{ alt_key: string | null }>()

  return row?.alt_key
}

// A code of the format that no other account is expected to hold: one in 8·10⁷, drawn by the real rule,
// not the mock above.
const { newAltKey: realNewAltKey } = await vi.importActual<AltKeyModule>(
  '#domain/_shared/alt-key/alt-key',
)
const freeCode = () => realNewAltKey()

describe('completeSignIn, the code of a new account', () => {
  it('@id:access-455-1 a new account gets the code the rule draws, stored as is', async () => {
    const code = freeCode()
    draws.scripted.push(code)

    const { user } = await completeSignIn(env, { identity: newIdentity() })

    expect(await altKeyOf(user.id)).toBe(code)
    expect(draws.count).toBe(1)
  })

  it('@id:access-455-3 a code another account holds is drawn again, and the new account gets another one', async () => {
    const holder = await completeSignIn(env, { identity: newIdentity() })
    const taken = await altKeyOf(holder.user.id)
    expect(taken).toMatch(ALT_KEY)
    const free = freeCode()
    draws.count = 0
    draws.scripted.push(taken ?? '', free)

    const { user } = await completeSignIn(env, { identity: newIdentity() })

    expect(draws.count).toBe(2)
    expect(await altKeyOf(user.id)).toBe(free)
    expect(await altKeyOf(holder.user.id)).toBe(taken)
  })

  it('@id:access-455-3 several codes taken in a row are all skipped', async () => {
    const holders = await Promise.all(
      [0, 1, 2].map(() => completeSignIn(env, { identity: newIdentity() })),
    )
    const taken = await Promise.all(holders.map(({ user }) => altKeyOf(user.id)))
    const free = freeCode()
    draws.count = 0
    draws.scripted.push(...taken.map((code) => code ?? ''), free)

    const { user } = await completeSignIn(env, { identity: newIdentity() })

    expect(draws.count).toBe(4)
    expect(await altKeyOf(user.id)).toBe(free)
  })

  it('@id:access-455-3 a code another account takes at the same moment is refused by the database, and the new account gets another one', async () => {
    const holder = await completeSignIn(env, { identity: newIdentity() })
    const [stolen, free] = [freeCode(), freeCode()]
    draws.count = 0
    draws.scripted.push(stolen, free)
    const steal = () =>
      env.DB_GLOBAL.prepare('UPDATE core_user SET alt_key = ? WHERE id = ?')
        .bind(stolen, holder.user.id)
        .run()

    const { user } = await completeSignIn(
      { ...env, DB_GLOBAL: racingGlobalDb({ isTime: () => draws.count > 0, write: steal }) },
      { identity: newIdentity() },
    )

    expect(draws.count).toBe(2)
    expect(await altKeyOf(user.id)).toBe(free)
    expect(await altKeyOf(holder.user.id)).toBe(stolen)
  })

  it('@id:access-455-2 signing in again, also with a new email, keeps the code', async () => {
    const identity = newIdentity()
    const first = await completeSignIn(env, { identity })
    const code = await altKeyOf(first.user.id)
    draws.scripted.push(freeCode(), freeCode())

    await completeSignIn(env, { identity })
    await completeSignIn(env, { identity: { ...identity, email: `renamed-${identity.email}` } })

    expect(code).toMatch(ALT_KEY)
    expect(await altKeyOf(first.user.id)).toBe(code)
  })
})
