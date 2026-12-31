import { type APIRequestContext, expect, test } from '@playwright/test'
import { LOCAL_ONLY, person } from './history/history.test-support'
import { expectProblem, isStaging, ownNorthwind } from './units/units.test-support'

// Ticket #411: what an administrator of a branch may invite to, through the API.

type Listed = {
  counts: { state: Record<string, number> }
}

const emailFor = (name: string) => `${name}.${crypto.randomUUID().slice(0, 8)}@northwind.example`

const invite = (
  api: APIRequestContext,
  {
    slug,
    unitId,
    roleKey = 'member',
    email = emailFor('ana'),
  }: { slug: string; unitId: string; roleKey?: string; email?: string },
) =>
  api.post(`/api/t/${slug}/invitations`, {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { items: [{ email, roleKey, unitId }] },
  })

async function listed(api: APIRequestContext, slug: string) {
  const response = await api.get(`/api/t/${slug}/members`)
  expect(response.status()).toBe(200)

  return (await response.json()) as Listed
}

test('@id:companies-411-5 an administrator of Sede Norte invites only there and inside, with the roles held there', async () => {
  test.skip(isStaging, LOCAL_ONLY)
  const { company, tree } = await ownNorthwind()
  const { slug } = company
  const { api: bea } = await person(company, {
    name: 'Bea',
    roles: [{ role: 'admin', unitId: tree.sedeNorte }],
  })

  for (const unitId of [tree.sedeNorte, tree.almacenNorte])
    expect((await invite(bea, { slug, unitId, email: emailFor('eva') })).status()).toBe(201)
  for (const unitId of [tree.sedeSur, tree.finanzas, company.id])
    await expectProblem(await invite(bea, { slug, unitId }), {
      status: 404,
      code: 'companies.not_found',
    })
  await expectProblem(await invite(bea, { slug, unitId: tree.sedeNorte, roleKey: 'owner' }), {
    status: 403,
    code: 'companies.role_not_held',
  })
  expect((await listed(bea, slug)).counts.state).toMatchObject({ invited: 2 })
})
