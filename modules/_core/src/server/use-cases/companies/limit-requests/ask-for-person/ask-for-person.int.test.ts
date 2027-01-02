import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { newSession } from '../../creation/create-company/create-company.test-support'
import { OWNED, PLACES, requestsOf, solBakery } from '../_shared/limit-requests.test-support'

// Ticket #829: a person asks to own more companies.

describe('a person asks for more', () => {
  it('@id:companies-829-5 it is theirs, and of none of their companies', async () => {
    const { owner, company, api } = await solBakery()
    const marta = requestsOf(owner)

    await marta.asked({ key: OWNED, asked: 10 })

    expect((await marta.owned()).request).toMatchObject({ status: 'waiting', by: { isMe: true } })
    expect((await api.places()).request).toBeNull()
    const { results } = await env.DB_GLOBAL.prepare(
      'SELECT tenant_id, user_id FROM core_request WHERE user_id = ? OR tenant_id = ?',
    )
      .bind(owner.userId, company.id)
      .all()
    expect(results).toEqual([{ tenant_id: null, user_id: owner.userId }])
    expect((await requestsOf(await newSession()).owned()).request).toBeNull()
  })

  it('what is of a company is not asked for here', async () => {
    const api = requestsOf(await newSession())

    await expectProblem(await api.ask({ key: PLACES, asked: 1000 }), {
      status: 400,
      code: 'companies.invalid_request',
    })
  })
})

describe('the requests go with whom they are for', () => {
  it('with the company, and with the person', async () => {
    const { owner, company, api } = await solBakery()
    await api.asked({ key: PLACES, asked: 10 })
    const someone = await newSession()
    await requestsOf(someone).asked({ key: OWNED, asked: 10 })
    const left = async () =>
      (
        await env.DB_GLOBAL.prepare(
          'SELECT id FROM core_request WHERE tenant_id = ? OR user_id = ?',
        )
          .bind(company.id, someone.userId)
          .all()
      ).results.length
    expect(await left()).toBe(2)

    await env.DB_GLOBAL.batch([
      env.DB_GLOBAL.prepare('DELETE FROM core_user_membership WHERE tenant_id = ?').bind(
        company.id,
      ),
      env.DB_GLOBAL.prepare('DELETE FROM core_company_contact WHERE tenant_id = ?').bind(
        company.id,
      ),
      env.DB_GLOBAL.prepare('DELETE FROM core_company_creation_request WHERE tenant_id = ?').bind(
        company.id,
      ),
      env.DB_GLOBAL.prepare('DELETE FROM core_company WHERE id = ?').bind(company.id),
      env.DB_GLOBAL.prepare('DELETE FROM core_user_session WHERE user_id = ?').bind(someone.userId),
      env.DB_GLOBAL.prepare('DELETE FROM core_user_identity WHERE user_id = ?').bind(
        someone.userId,
      ),
      env.DB_GLOBAL.prepare('DELETE FROM core_user WHERE id = ?').bind(someone.userId),
    ])

    expect(owner.userId).not.toBe(someone.userId)
    expect(await left()).toBe(0)
  })
})
