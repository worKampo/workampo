import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

// Ticket #411: the codes of the invitations of a company never repeat, not even inside one request. The seam is the
// domain rule `newAltKey`: here it answers the codes a test scripts, then falls back to the real rule.
type AltKeyModule = typeof import('#domain/_shared/alt-key/alt-key')

const draws = vi.hoisted(() => ({ scripted: [] as string[] }))

vi.mock('#domain/_shared/alt-key/alt-key', async (original) => {
  const real = await original<AltKeyModule>()

  return {
    ...real,
    newAltKey: (randomInt?: (max: number) => number) =>
      draws.scripted.shift() ?? real.newAltKey(randomInt),
  }
})

// Imported afresh, so the app they build calls the mock: the Worker is loaded before it, with the real rule.
let people: typeof import('../../members/_shared/northwind.test-support')
let support: typeof import('../_shared/invitations-api.test-support')

beforeAll(async () => {
  vi.resetModules()
  people = await import('../../members/_shared/northwind.test-support')
  support = await import('../_shared/invitations-api.test-support')
})

afterEach(() => {
  draws.scripted.length = 0
})

const INVITED = 'BKR-4827'

async function northwind() {
  const { owner, company, tree } = await people.northwindWithPeople()

  return {
    api: support.invitationsApi({ token: owner.token, company }),
    itemFor: (name: string) => support.itemFor(tree.sedeNorte.id, { name }),
  }
}

const codesOf = async (response: Response) => {
  expect(response.status).toBe(201)
  const { items } = await response.json<{ items: { altKey: string }[] }>()

  return items.map(({ altKey }) => altKey)
}

describe('the codes of the invitations', () => {
  it('@id:companies-411-1 one drawn twice in a request is drawn again', async () => {
    const { api, itemFor } = await northwind()
    draws.scripted.push(INVITED, INVITED)

    const codes = await codesOf(await api.create([itemFor('eva'), itemFor('luis')]))

    expect(draws.scripted).toEqual([])
    expect(codes).toContain(INVITED)
    expect(new Set(codes).size).toBe(2)
  })

  it('@id:companies-411-1 one another invitation of the company holds is drawn again', async () => {
    const { api, itemFor } = await northwind()
    draws.scripted.push(INVITED)
    expect(await codesOf(await api.create([itemFor('eva')]))).toEqual([INVITED])

    draws.scripted.push(INVITED)
    const [code] = await codesOf(await api.create([itemFor('luis')]))

    expect(draws.scripted).toEqual([])
    expect(code).not.toBe(INVITED)
  })
})
