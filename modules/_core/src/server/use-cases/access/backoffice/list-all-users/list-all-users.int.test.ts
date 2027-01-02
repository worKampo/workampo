import { env } from 'cloudflare:workers'
import { expectProblem, newEmail } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import type { StaffRole } from '#domain/access/staff'
import { sessionToken, signIn } from '../../access.test-support'
import { addCompany, addUser } from '../../all-users.test-support'
import { bo, staffInside } from '../../staff.test-support'

// Ticket #342: every account, for worKampo's team, from DB_GLOBAL alone.

type Listed = {
  items: {
    name: string | null
    email: string
    company: { name: string; roleKey: string | null } | null
    companies: number
    asksMore: boolean
  }[]
  total: number
  counts: Record<string, Record<string, number>>
  companies: { id: string; name: string }[]
}

async function read(query = '', role: StaffRole = 'support') {
  const { cookie } = await staffInside(role)
  const response = await bo(`/users${query}`, { cookie })
  expect(response.status).toBe(200)

  return response.json<Listed>()
}

// The staff who ask are accounts too: each test names its own with a word nobody else has.
const newWord = () => `w${crypto.randomUUID().slice(0, 8)}`
const names = ({ items }: Listed) => items.map(({ name }) => name)

describe('every account', () => {
  it.each<StaffRole>(['owner', 'admin', 'support'])(
    '@id:access-342-1 the %s finds them by name, each with its first company, its role there and how many it has',
    async (role) => {
      const word = newWord()
      const sol = await addCompany('Sol Bakery')
      const bosque = await addCompany('Ábaco Verde')
      await addUser({
        name: `Lucía ${word}`,
        companies: [
          { company: sol, role: 'owner' },
          { company: bosque, role: 'admin' },
        ],
      })
      await addUser({ name: `Pablo ${word}` })

      const listed = await read(`?q=lucia%20${word}`, role)
      const all = await read(`?q=${word}`, role)

      expect(listed.items).toMatchObject([
        {
          name: `Lucía ${word}`,
          company: { name: 'Ábaco Verde', roleKey: 'admin' },
          companies: 2,
        },
      ])
      expect(all.items[1]).toMatchObject({ company: null, companies: 0 })
      expect(all.total).toBe(2)
    },
  )

  it('finds by email, and who has no name is sorted by it', async () => {
    const word = newWord()
    await addUser({ name: 'Zoe', email: `a.${word}@example.com` })
    await addUser({ email: `m.${word}@example.com` })

    const { items } = await read(`?q=${word}@`)

    expect(items.map(({ email }) => email)).toEqual([
      `m.${word}@example.com`,
      `a.${word}@example.com`,
    ])
  })

  it('sorts by the name of the company, with who has none always last', async () => {
    const word = newWord()
    const [b, a] = [await addCompany('Bosque'), await addCompany('Almacén')]
    await addUser({ name: `1 ${word}` })
    await addUser({ name: `2 ${word}`, companies: [{ company: b }] })
    await addUser({ name: `3 ${word}`, companies: [{ company: a }] })

    const up = await read(`?q=${word}&sort=company`)
    const down = await read(`?q=${word}&sort=-company`)

    expect(names(up)).toEqual([`3 ${word}`, `2 ${word}`, `1 ${word}`])
    expect(names(down)).toEqual([`2 ${word}`, `3 ${word}`, `1 ${word}`])
  })
})

describe('asking for some', () => {
  it('@id:access-342-3 those of a company: who is turned off too, who is leaving no longer', async () => {
    const northwind = await addCompany('Northwind')
    const other = await addCompany('Talleres')
    await addUser({ name: 'Ana', companies: [{ company: northwind, role: 'owner' }] })
    await addUser({ name: 'Bea', companies: [{ company: northwind, status: 'suspended' }] })
    await addUser({ name: 'Ido', companies: [{ company: northwind, status: 'leaving' }] })
    await addUser({ name: 'Otra', companies: [{ company: other }] })

    const listed = await read(`?f.company=${northwind}`)

    expect(names(listed)).toEqual(['Ana', 'Bea'])
    expect(listed.counts.company?.[northwind]).toBe(2)
    expect(listed.companies).toContainEqual({ id: northwind, name: 'Northwind' })
  })

  it('by having companies and by language, with the search and every sort at once', async () => {
    const word = newWord()
    const company = await addCompany('Northwind')
    await addUser({ name: `Ana ${word}`, language: 'ca', companies: [{ company }] })
    await addUser({ name: `Bea ${word}`, language: 'es' })
    await addUser({ name: `Cai ${word}` })

    const asked = (filters: string) => read(`?q=${word}&${filters}`).then(names)

    expect(await asked('f.companies=none')).toEqual([`Bea ${word}`, `Cai ${word}`])
    expect(await asked('f.language=none')).toEqual([`Cai ${word}`])
    for (const sort of ['name', '-name', 'company', '-company'])
      expect(
        await asked(`f.company=${company}&f.companies=some&f.language=ca,es&sort=${sort}`),
      ).toEqual([`Ana ${word}`])
  })

  it('@id:companies-829-5 who asks for more for themselves, not who is in a company that does', async () => {
    const word = newWord()
    const company = await addCompany('Sol Bakery')
    const { id } = await addUser({ name: `Sara ${word}` })
    await addUser({ name: `Nora ${word}`, companies: [{ company }] })
    for (const [tenantId, userId] of [
      [company, null],
      [null, id],
    ])
      await env.DB_GLOBAL.prepare(
        "INSERT INTO core_request (id, kind, subject, tenant_id, user_id, requested_by, asked, had, status, created_at) VALUES (?, 'limit', 'core.max-owned', ?, ?, 'u1', '10', '3', 'waiting', '2026-10-28T10:00:00.000Z')",
      )
        .bind(crypto.randomUUID(), tenantId, userId)
        .run()

    const every = await read(`?q=${word}`)
    const some = await read(`?q=${word}&f.asks=more`)

    expect(every.items.map(({ asksMore }) => asksMore)).toEqual([false, true])
    expect(names(some)).toEqual([`Sara ${word}`])
    expect(every.counts.asks?.more).toBeGreaterThanOrEqual(1)
  })

  it('takes more companies than D1 binds values', async () => {
    const ids = Array.from({ length: 150 }, () => crypto.randomUUID())

    expect((await read(`?f.company=${ids.join(',')}`)).total).toBe(0)
  })

  it('refuses a filter it does not have', async () => {
    const { cookie } = await staffInside('support')

    await expectProblem(await bo('/users?f.state=blocked', { cookie }), {
      status: 400,
      code: 'access.invalid_request',
    })
  })
})

describe('who may ask', () => {
  it('@id:access-342-4 a session of the app, or none, gets no data', async () => {
    const { id } = await addUser({ name: 'Ana' })
    const token = sessionToken(await signIn({ email: newEmail() }))

    for (const path of ['/users', `/users/${id}`])
      for (const cookie of [undefined, `__Host-session=${token}`, `__Host-bo-session=${token}`])
        await expectProblem(await bo(path, { cookie }), {
          status: 401,
          code: 'access.unauthenticated',
        })
  })
})
