import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { changeLimitTo } from '../../../_shared/read-limit/read-limit.test-support'
import { addMember, seedNorthwind } from '../../units/units.test-support'
import { PEOPLE, PLACES, requestsOf, solBakery } from '../_shared/limit-requests.test-support'

// Ticket #829: a company asks for more people or places.

const TEN = { key: PLACES, asked: 10, purpose: 'Abrimos dos fincas' }
const INVALID = { status: 400, code: 'companies.invalid_request' }

describe('a company asks for more', () => {
  it('@id:companies-829-1 whoever asked reads that it is sent', async () => {
    const { api } = await solBakery()
    expect((await api.places()).request).toBeNull()

    await api.asked(TEN)

    expect(await api.places()).toMatchObject({
      max: 3,
      request: { status: 'waiting', at: expect.any(String), by: { isMe: true } },
    })
  })

  it('@id:companies-829-2 another one reads who asked, and cannot ask again', async () => {
    const { company, api } = await solBakery()
    const lucia = await addMember(company, { name: 'Lucía', roles: [{ role: 'admin' }] })
    await api.asked(TEN)
    const other = requestsOf(lucia, company.slug)

    await expectProblem(await other.ask({ ...TEN, asked: 20 }), {
      status: 409,
      code: 'companies.already_requested',
    })

    const { request } = await other.places()
    expect(request).toMatchObject({ by: { name: expect.any(String), isMe: false } })
    // Another limit has its own.
    expect((await other.people()).request).toBeNull()
    await changeLimitTo(5, { key: PEOPLE, tenantId: company.id })
    await other.asked({ key: PEOPLE, asked: 10 })
    expect((await other.people()).request).toMatchObject({ status: 'waiting', by: { isMe: true } })
  })

  it('who asked is named to whoever sees them or is below them, never to another branch', async () => {
    const { owner, company } = await solBakery()
    const { sedeNorte, almacenNorte, sedeSur } = await seedNorthwind(company)
    const adminOf = (unitId: string) => addMember(company, { roles: [{ role: 'admin', unitId }] })
    const byFor = async ({ token }: { token: string }) => {
      const api = requestsOf({ token }, company.slug)
      const limits = [await api.places(), await api.people()]

      return limits.map(({ request }) => (request as { by: object } | null)?.by)
    }
    const named = { name: 'Carla', isMe: false }
    const carla = await adminOf(sedeNorte.id)
    await env.DB_GLOBAL.prepare("UPDATE core_user SET name = 'Carla' WHERE id = ?")
      .bind(carla.userId)
      .run()
    for (const key of [PLACES, PEOPLE])
      await requestsOf(carla, company.slug).asked({ key, asked: 300 })
    const sur = await adminOf(sedeSur.id)

    expect(await byFor(owner)).toEqual([named, named])
    expect(await byFor(await adminOf(almacenNorte.id))).toEqual([named, named])
    const unnamed = { name: null, isMe: false }
    expect(await byFor(sur)).toEqual([unnamed, unnamed])
    const refused = await requestsOf(sur, company.slug).ask({ ...TEN, asked: 300 })
    expect(refused.status).toBe(409)
    expect(await refused.text()).not.toContain('Carla')
  })

  it('the two sent at once leave one, and another company is not touched', async () => {
    const [sol, other] = [await solBakery(), await solBakery()]

    const answers = await Promise.all([sol.api.ask(TEN), sol.api.ask(TEN)])

    expect(answers.map(({ status }) => status).sort()).toEqual([201, 409])
    expect((await other.api.places()).request).toBeNull()
    await expectProblem(await requestsOf(other.owner, sol.company.slug).ask(TEN), {
      status: 404,
      code: 'companies.not_found',
    })
  })

  it('the same one sent again is the same, and with another figure or from someone else it is not', async () => {
    const { company, api } = await solBakery()
    const lucia = await addMember(company, { roles: [{ role: 'admin' }] })
    const id = crypto.randomUUID()
    const mismatch = { status: 422, code: 'companies.idempotency_mismatch' }

    expect((await api.ask(TEN, id)).status).toBe(201)
    expect((await api.ask(TEN, id)).status).toBe(201)

    await expectProblem(await api.ask({ ...TEN, asked: 11 }, id), mismatch)
    await expectProblem(await requestsOf(lucia, company.slug).ask(TEN, id), mismatch)
  })

  it.each([
    ['as many as there may be', { asked: 3 }],
    ['fewer', { asked: 2 }],
    ['more than any may have', { asked: 1_000_000 }],
    ['no figure', { asked: 'ten' }],
    ['too long a purpose', { purpose: 'a'.repeat(501) }],
    ['the saved views', { key: 'core.max-views' }],
    ['the companies a person owns', { key: 'core.max-owned' }],
  ])('%s is refused', async (_, wrong) => {
    const { api } = await solBakery()

    await expectProblem(await api.ask({ ...TEN, ...wrong }), INVALID)

    expect((await api.places()).request).toBeNull()
  })

  it('only whoever may add one', async () => {
    const { company } = await solBakery()
    const member = await addMember(company, { roles: [{ role: 'member' }] })

    for (const key of [PLACES, PEOPLE])
      await expectProblem(await requestsOf(member, company.slug).ask({ key, asked: 1000 }), {
        status: 403,
        code: 'companies.forbidden',
      })
  })
})
