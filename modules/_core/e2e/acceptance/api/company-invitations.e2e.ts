import { type APIRequestContext, expect, test } from '@playwright/test'
import { LOCAL_ONLY, person } from './history/history.test-support'
import { expectProblem, isStaging, ownNorthwind, sql } from './units/units.test-support'

// Ticket #411: the invitations as the API shows them to a signed-in person.

type Invitation = {
  id: string
  email: string
  link: string | null
  expiresAt: string
  accesses: { roleKey: string; unit: { name: string } }[]
}
type Listed = {
  items: { id: string; type: string; email: string; status: string }[]
  counts: { state: Record<string, number> }
}

const DAY = 24 * 60 * 60 * 1000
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

async function invited(api: APIRequestContext, asked: Parameters<typeof invite>[1]) {
  const response = await invite(api, asked)
  expect(response.status()).toBe(201)
  const [invitation] = ((await response.json()) as { items: Invitation[] }).items
  if (!invitation) throw new Error('the creation answered no invitation')

  return invitation
}

type One = { slug: string; id: string }

const read = (api: APIRequestContext, { slug, id }: One) =>
  api.get(`/api/t/${slug}/invitations/${id}`)

// The empty JSON body gets the request past the CSRF check with no Origin.
const renew = (api: APIRequestContext, { slug, id }: One) =>
  api.post(`/api/t/${slug}/invitations/${id}/renew`, { data: {} })

const cancel = (api: APIRequestContext, { slug, id }: One) =>
  api.post(`/api/t/${slug}/invitations/${id}/cancel`, { data: {} })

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

test('@id:companies-411-3 renewing gives another link for seven more days', async () => {
  const { owner, company, tree } = await ownNorthwind()
  const { slug } = company
  const invitation = await invited(owner, { slug, unitId: tree.sedeNorte })
  expect(invitation.link).toContain('/invite/')

  const response = await renew(owner, { slug, id: invitation.id })

  expect(response.status()).toBe(200)
  const after = (await response.json()) as Invitation
  expect(after.link).toContain('/invite/')
  expect(after.link).not.toBe(invitation.link)
  expect(Date.parse(after.expiresAt)).toBeGreaterThan(Date.now() + 7 * DAY - 60_000)
  expect(await (await read(owner, { slug, id: invitation.id })).json()).toEqual(after)
})

test('@id:companies-411-4 a cancelled invitation leaves Equipo and its link is nowhere', async () => {
  const { owner, company, tree } = await ownNorthwind()
  const { slug } = company
  const invitation = await invited(owner, { slug, unitId: tree.sedeNorte })
  expect((await listed(owner, slug)).items.map(({ id }) => id)).toContain(invitation.id)

  expect((await cancel(owner, { slug, id: invitation.id })).status()).toBe(204)

  expect((await listed(owner, slug)).items.map(({ id }) => id)).not.toContain(invitation.id)
  for (const ask of [read, renew, cancel])
    await expectProblem(await ask(owner, { slug, id: invitation.id }), {
      status: 404,
      code: 'companies.not_found',
    })
})

test('@id:companies-411-8 an invitation of eight days ago is still in Equipo with no link, and renewing gives one', async () => {
  test.skip(isStaging, 'time passing is written into the local database')
  const { owner, company, tree } = await ownNorthwind()
  const { slug } = company
  const invitation = await invited(owner, { slug, unitId: tree.sedeNorte })
  const at = (daysAgo: number) => new Date(Date.now() - daysAgo * DAY).toISOString()
  await sql(
    'shard-1-local',
    `UPDATE core_invitation SET created_at = '${at(8)}', expires_at = '${at(1)}' WHERE id = '${invitation.id}'`,
  )

  expect((await listed(owner, slug)).items.find(({ id }) => id === invitation.id)).toMatchObject({
    status: 'invited',
  })
  expect(await (await read(owner, { slug, id: invitation.id })).json()).toMatchObject({
    link: null,
  })
  const renewed = (await (await renew(owner, { slug, id: invitation.id })).json()) as Invitation
  expect(renewed.link).toContain('/invite/')
  expect(renewed.link).not.toBe(invitation.link)
})

test('@id:companies-411-10 renewing again right away is refused and the link stays', async () => {
  const { owner, company, tree } = await ownNorthwind()
  const { slug } = company
  const invitation = await invited(owner, { slug, unitId: tree.sedeNorte })
  const first = await renew(owner, { slug, id: invitation.id })
  expect(first.status()).toBe(200)
  const { link } = (await first.json()) as Invitation

  await expectProblem(await renew(owner, { slug, id: invitation.id }), {
    status: 409,
    code: 'companies.invitation_renewed_recently',
  })

  expect(await (await read(owner, { slug, id: invitation.id })).json()).toMatchObject({ link })
})
