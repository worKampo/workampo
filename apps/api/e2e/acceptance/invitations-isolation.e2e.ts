import { type APIRequestContext, expect, test } from '@playwright/test'
import { newEmail } from '../../../../e2e/support/acceptance-support'
import {
  addNamedMember,
  expectProblem,
  isStaging,
  ownNorthwind,
} from '../../../../modules/_core/e2e/acceptance/api/units/units.test-support'
import { answerOf } from './answers.test-support'

// Ticket #411: an invitation of another company, or of a branch that is not the caller's, is the one nobody has, on the
// four routes of the invitations.
test("@id:companies-411-22 another company's invitation, and another branch's, are the 404 of nobody", async () => {
  test.skip(isStaging, 'the roles of other people are written into the local database')
  const { owner, company, tree } = await ownNorthwind()
  const other = await ownNorthwind()
  const { api: admin } = await addNamedMember(company, {
    roles: [{ role: 'admin', unitId: tree.sedeNorte }],
    name: 'Yo Norte',
  })
  const invite = (api: APIRequestContext, { slug, unitId }: { slug: string; unitId: string }) =>
    api.post(`/api/t/${slug}/invitations`, {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
      data: { items: [{ email: newEmail(), roleKey: 'member', unitId }] },
    })
  const invited = async (api: APIRequestContext, at: { slug: string; unitId: string }) => {
    const response = await invite(api, at)
    expect(response.status()).toBe(201)
    const [invitation] = ((await response.json()) as { items: { id: string; email: string }[] })
      .items

    return invitation ?? { id: '', email: '' }
  }
  const { slug } = company
  const foreign = await invited(other.owner, {
    slug: other.company.slug,
    unitId: other.tree.sedeNorte,
  })
  const outside = await invited(owner, { slug, unitId: tree.sedeSur })
  const before = await (await owner.get(`/api/t/${slug}/invitations/${outside.id}`)).json()
  const missing = '01940000-0000-7000-8000-000000000999'
  const asks = [
    { method: 'GET', action: '' },
    { method: 'POST', action: '/renew' },
    { method: 'POST', action: '/cancel' },
  ]

  for (const [who, id] of [
    [owner, foreign.id],
    [admin, foreign.id],
    [admin, outside.id],
  ] as const)
    for (const { method, action } of asks) {
      const ask = (of: string) =>
        answerOf(who, { method, path: `/api/t/${slug}/invitations/${of}${action}` })
      const answer = await ask(id)
      expect(answer.status, `${method} ${action}`).toBe(404)
      expect(JSON.parse(answer.body)).toMatchObject({ code: 'companies.not_found' })
      expect(answer.body, `${method} ${action}`).toBe((await ask(missing)).body)
    }
  await expectProblem(await invite(admin, { slug, unitId: other.tree.sedeNorte }), {
    status: 404,
    code: 'companies.not_found',
  })

  const list = await (await admin.get(`/api/t/${slug}/members`)).text()
  expect(list).not.toContain(outside.email)
  expect(list).not.toContain(foreign.email)
  expect(await (await owner.get(`/api/t/${slug}/invitations/${outside.id}`)).json()).toEqual(before)
  expect(
    (await other.owner.get(`/api/t/${other.company.slug}/invitations/${foreign.id}`)).status(),
  ).toBe(200)
})
