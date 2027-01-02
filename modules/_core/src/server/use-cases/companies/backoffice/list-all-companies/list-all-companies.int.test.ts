import { env } from 'cloudflare:workers'
import { expectProblem, newEmail } from '@workampo/server/testing/api-requests'
import { beforeEach, describe, expect, it } from 'vitest'
import type { StaffRole } from '#domain/access/staff'
import { sessionToken, signIn } from '../../../access/access.test-support'
import { bo, staffInside } from '../../../access/staff.test-support'

// Ticket #336: every company, for worKampo's team, from DB_GLOBAL alone.

type Listed = {
  items: {
    name: string
    state: string
    people: number
    asksMore: boolean
    owner: { name: string | null; email: string } | null
  }[]
  total: number
  counts: Record<string, Record<string, number>>
}

type Given = { name: string; daysAgo: number; status?: string; people?: number; email?: string }

const DAY_MS = 24 * 60 * 60 * 1000

// A company with its owner and as many more people as `people` says, all of them only in DB_GLOBAL.
async function addCompany({ name, daysAgo, status = 'active', people = 1, email }: Given) {
  const id = crypto.randomUUID()
  const at = new Date(Date.now() - daysAgo * DAY_MS).toISOString()
  const slug = `${name.toLowerCase().replace(/[^a-z]+/g, '-')}-${id.slice(0, 8)}`
  await env.DB_GLOBAL.prepare(
    "INSERT INTO core_company (id, slug, name, shard_id, status, created_at, updated_at, updated_by) VALUES (?, ?, ?, 'shard-1', ?, ?, ?, 'test')",
  )
    .bind(id, slug, name, status, at, at)
    .run()
  for (let index = 0; index < people; index++) {
    const userId = crypto.randomUUID()
    await env.DB_GLOBAL.batch([
      env.DB_GLOBAL.prepare(
        'INSERT INTO core_user (id, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      ).bind(userId, index === 0 && email ? email : `${userId}@example.com`, `P${index}`, at, at),
      env.DB_GLOBAL.prepare(
        "INSERT INTO core_user_membership (id, tenant_id, user_id, status, main_role, created_at, updated_at, updated_by) VALUES (?, ?, ?, 'active', ?, ?, ?, 'test')",
      ).bind(crypto.randomUUID(), id, userId, index === 0 ? 'owner' : 'member', at, at),
    ])
  }

  return { id, slug }
}

// A request of that company for more places.
const addRequest = (companyId: string, status: 'waiting' | 'granted') =>
  env.DB_GLOBAL.prepare(
    "INSERT INTO core_request (id, kind, subject, tenant_id, requested_by, asked, had, status, created_at) VALUES (?, 'limit', 'core.max-places', ?, 'u1', '10', '3', ?, ?)",
  )
    .bind(crypto.randomUUID(), companyId, status, new Date().toISOString())
    .run()

async function read(query = '') {
  const { cookie } = await staffInside('support')
  const response = await bo(`/companies${query}`, { cookie })
  expect(response.status).toBe(200)

  return response.json<Listed>()
}

const names = ({ items }: Listed) => items.map(({ name }) => name)

beforeEach(async () => {
  await env.DB_GLOBAL.batch([
    env.DB_GLOBAL.prepare('DELETE FROM core_user_membership'),
    env.DB_GLOBAL.prepare('DELETE FROM core_company'),
  ])
})

describe('every company', () => {
  it.each<StaffRole>(['owner', 'admin', 'support'])(
    '@id:companies-336-1 the %s sees each one with its owner, state and people, newest first',
    async (role) => {
      const email = `${crypto.randomUUID()}@example.com`
      await addCompany({ name: 'Northwind Sur', daysAgo: 30 })
      await addCompany({ name: 'Northwind Logistics', daysAgo: 1, people: 3, email })
      const { cookie } = await staffInside(role)

      const listed = await (await bo('/companies', { cookie })).json<Listed>()

      expect(names(listed)).toEqual(['Northwind Logistics', 'Northwind Sur'])
      expect(listed.items[0]).toMatchObject({
        state: 'active',
        people: 3,
        owner: { name: 'P0', email },
      })
    },
  )

  it('@id:companies-336-1 the figures count all of them, whatever is asked', async () => {
    await addCompany({ name: 'Vieja', daysAgo: 30, people: 2 })
    await addCompany({ name: 'Nueva', daysAgo: 6 })
    await addCompany({ name: 'En prueba', daysAgo: 8, status: 'trialing' })
    await addCompany({ name: 'Se va', daysAgo: 30, status: 'deleting' })

    const { total, counts } = await read('?q=vieja')

    expect(total).toBe(1)
    expect(counts).toEqual({
      state: { active: 3, deleting: 1 },
      created: { week: 1 },
      people: { alone: 3, team: 1 },
      asks: { more: 0 },
    })
  })

  it('who is leaving is not counted, and a company left without owner is still there', async () => {
    const { id } = await addCompany({ name: 'Northwind', daysAgo: 1, people: 2 })
    await env.DB_GLOBAL.prepare(
      "UPDATE core_user_membership SET status = 'leaving' WHERE tenant_id = ? AND main_role = 'owner'",
    )
      .bind(id)
      .run()

    const { items } = await read()

    expect(items).toEqual([expect.objectContaining({ people: 1, owner: null })])
  })
})

describe('asking for some', () => {
  it('@id:companies-336-2 «north» among the new ones finds only the one of yesterday', async () => {
    await addCompany({ name: 'Northwind Logistics', daysAgo: 1 })
    await addCompany({ name: 'Northwind Sur', daysAgo: 30 })
    await addCompany({ name: 'Talleres', daysAgo: 1 })

    expect(names(await read('?q=north&f.created=week'))).toEqual(['Northwind Logistics'])
  })

  it('finds by name without accents, by address and by the email of the owner', async () => {
    const email = `${crypto.randomUUID()}@example.com`
    const { slug } = await addCompany({ name: 'Almacén Ñandú', daysAgo: 1, email })
    await addCompany({ name: 'Talleres', daysAgo: 1 })

    for (const q of ['almacen nandu', slug.slice(-8), email.slice(0, 12)])
      expect(names(await read(`?q=${encodeURIComponent(q)}`))).toEqual(['Almacén Ñandú'])
  })

  it('filters by state and people, both with the search and every sort at once', async () => {
    await addCompany({ name: 'Con equipo', daysAgo: 1, people: 2 })
    await addCompany({ name: 'Sola', daysAgo: 1 })
    await addCompany({ name: 'Se va', daysAgo: 1, status: 'deleting', people: 2 })

    for (const sort of ['name', 'owner', '-state', '-people', 'created'])
      expect(
        names(
          await read(
            `?q=e&f.state=active&f.people=team&f.created=week&sort=${encodeURIComponent(sort)}`,
          ),
        ),
      ).toEqual(['Con equipo'])
  })

  it('@id:companies-829-3 those that ask for more: who has an answer is no longer one', async () => {
    const asking = await addCompany({ name: 'Sol Bakery', daysAgo: 30 })
    const answered = await addCompany({ name: 'Northwind', daysAgo: 1 })
    await addRequest(asking.id, 'waiting')
    await addRequest(answered.id, 'granted')

    const every = await read()
    const some = await read('?f.asks=more')

    expect(every.items.map(({ name, asksMore }) => [name, asksMore])).toEqual([
      ['Northwind', false],
      ['Sol Bakery', true],
    ])
    expect(names(some)).toEqual(['Sol Bakery'])
    expect(every.counts.asks).toEqual({ more: 1 })
  })

  it('sorts by people and gives one page', async () => {
    await addCompany({ name: 'Una', daysAgo: 1 })
    await addCompany({ name: 'Tres', daysAgo: 2, people: 3 })
    await addCompany({ name: 'Dos', daysAgo: 3, people: 2 })

    const listed = await read('?sort=-people&pageSize=2')

    expect(names(listed)).toEqual(['Tres', 'Dos'])
    expect(listed.total).toBe(3)
  })

  it('refuses a filter it does not have', async () => {
    const { cookie } = await staffInside('support')

    await expectProblem(await bo('/companies?f.language=es', { cookie }), {
      status: 400,
      code: 'companies.invalid_request',
    })
  })
})

describe('who may ask', () => {
  it('@id:companies-336-4 a session of the app, or none, gets no data', async () => {
    const { id } = await addCompany({ name: 'Northwind', daysAgo: 1 })
    const token = sessionToken(await signIn({ email: newEmail() }))

    for (const path of ['/companies', `/companies/${id}`])
      for (const cookie of [undefined, `__Host-session=${token}`, `__Host-bo-session=${token}`])
        await expectProblem(await bo(path, { cookie }), {
          status: 401,
          code: 'access.unauthenticated',
        })
  })
})
