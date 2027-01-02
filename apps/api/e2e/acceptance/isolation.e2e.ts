import { type APIRequestContext, expect, request, test } from '@playwright/test'
import { FAKE_VALID_CODE, newEmail } from '../../../../e2e/support/acceptance-support'
import {
  addNamedMember,
  expectProblem,
  isStaging,
  ownNorthwind,
} from '../../../../modules/_core/e2e/acceptance/api/units/units.test-support'
import {
  snapshot,
  unitsApi,
} from '../../../../modules/_core/e2e/acceptance/api/units/units.units-api.test-support'
import { answerOf } from './answers.test-support'

// The app's module reads this define of wrangler.jsonc when it loads; outside the bundle it is unset.
Object.assign(globalThis, { __ALLOW_FAKE_IDENTITY__: false })
const { app } = await import('../../src/index')

// Every route a company owns, from the app itself: a new one joins the suite without being listed here.
const TENANT_PREFIX = '/api/t/:slug'
const tenantRoutes = [
  ...new Map(
    app.routes
      .filter((route) => route.method !== 'ALL' && route.path.startsWith(TENANT_PREFIX))
      .map((route) => [`${route.method} ${route.path}`, route]),
  ).values(),
]

const random = () => crypto.randomUUID().slice(0, 8)

async function signedIn(email = newEmail()) {
  const api = await request.newContext({
    ...baseUrl(),
    ignoreHTTPSErrors: true,
  })
  const response = await api.post('/api/sessions', { data: { email, code: FAKE_VALID_CODE } })
  expect(response.status()).toBe(201)

  return api
}

async function createCompany(api: APIRequestContext, slug: string) {
  const response = await api.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { name: `E2E ${slug}`, slug, defaultLanguage: 'es', userName: 'E2E' },
  })
  expect(response.status()).toBe(201)
}

const concrete = (path: string, slug: string) =>
  path.replace(':slug', slug).replace(/:[A-Za-z]+/g, '01940000-0000-7000-8000-000000000999')

test('@id:companies-90-12 the app registers routes under /api/t/:slug', () => {
  expect(tenantRoutes.length).toBeGreaterThan(0)
})

for (const route of tenantRoutes) {
  test(`@id:companies-90-12 ${route.method} ${route.path} answers another company, a missing one and an invalid slug with the same 404`, async () => {
    const member = await signedIn()
    const own = `e2e-own-${random()}`
    await createCompany(member, own)
    const stranger = await signedIn()
    const foreign = `e2e-foreign-${random()}`
    await createCompany(stranger, foreign)

    const cases = await Promise.all(
      [foreign, `e2e-missing-${random()}`, 'API', '-norte', 'ab'].map((slug) =>
        answerOf(member, { method: route.method, path: concrete(route.path, slug) }),
      ),
    )

    expect(cases[0]?.status).toBe(404)
    expect(JSON.parse(cases[0]?.body ?? '{}')).toMatchObject({ code: 'companies.not_found' })
    // The body names no slug, so every case must be byte-identical to the first.
    for (const answer of cases.slice(1)) expect(answer).toEqual(cases[0])
  })

  test(`@id:companies-90-12 ${route.method} ${route.path} never takes the company from a header or the query`, async () => {
    const member = await signedIn()
    const own = `e2e-own-${random()}`
    await createCompany(member, own)
    const stranger = await signedIn()
    const foreign = `e2e-foreign-${random()}`
    await createCompany(stranger, foreign)

    const response = await member.fetch(
      `${concrete(route.path, foreign)}?slug=${own}&tenant=${own}`,
      {
        method: route.method,
        headers: {
          'X-Tenant-ID': own,
          'X-Tenant-Slug': own,
          'X-Forwarded-Host': `${own}.workampo.test`,
        },
        ...(route.method !== 'GET' &&
          route.method !== 'HEAD' && { data: { slug: own, tenantId: own } }),
      },
    )

    expect(response.status()).toBe(404)
  })

  test(`@id:companies-90-12 ${route.method} ${route.path} answers the same 401 without a session, whatever the company`, async () => {
    const owner = await signedIn()
    const own = `e2e-own-${random()}`
    await createCompany(owner, own)
    const anonymous = await request.newContext({
      ...baseUrl(),
      ignoreHTTPSErrors: true,
    })

    const cases = await Promise.all(
      [own, `e2e-missing-${random()}`, 'API'].map((slug) =>
        answerOf(anonymous, { method: route.method, path: concrete(route.path, slug) }),
      ),
    )

    expect(cases[0]?.status).toBe(401)
    expect(JSON.parse(cases[0]?.body ?? '{}')).toMatchObject({ code: 'access.unauthenticated' })
    for (const answer of cases.slice(1)) expect(answer).toEqual(cases[0])
  })
}

// Ticket #592 (E21, decision 3 of #74): the branches too. In «Northwind Logistics», an admin only of Sede Norte asks
// every company route with each unit inside and outside the branch; no answer names a person who is only in Sede
// Sur, Almacén Sur or Finanzas. Their roles are written into the local databases: no endpoint gives them yet.
test('@id:companies-74-21 an admin only of Sede Norte gets nobody of Sede Sur, Almacén Sur or Finanzas through any company route', async () => {
  test.skip(isStaging, 'the roles of other people are written into the local database')
  test.setTimeout(120_000)
  const { owner, company, tree } = await ownNorthwind()
  await addNamedMember(company, {
    roles: [{ role: 'member', unitId: tree.almacenNorte }],
    name: 'Dani Norte',
  })
  const outsiders = [
    { name: 'Carla Sur', roles: [{ role: 'admin' as const, unitId: tree.sedeSur }] },
    { name: 'Alma Sur', roles: [{ role: 'member' as const, unitId: tree.almacenSur }] },
    { name: 'Fina Finanzas', roles: [{ role: 'admin' as const, unitId: tree.finanzas }] },
  ]
  // Carla's session, to rename at the end.
  let carla = owner
  for (const outsider of outsiders) {
    const { api } = await addNamedMember(company, outsider)
    if (outsider.name === 'Carla Sur') carla = api
  }
  const { api: admin } = await addNamedMember(company, {
    roles: [{ role: 'admin', unitId: tree.sedeNorte }],
    name: 'Yo Norte',
  })
  const inside = [tree.sedeNorte, tree.almacenNorte, tree.oficinaNorte]
  const outside = [company.id, tree.sedeSur, tree.almacenSur, tree.finanzas]
  const filled = (path: string, unit: string) =>
    path.replace(':slug', company.slug).replace(/:[A-Za-z]+/g, unit)
  const answers: { asked: string; body: string }[] = []

  // Ticket #356 (E5): the saved views belong to a person, not to a unit. Carla has one in each table before anything is
  // asked, with her name in what it keeps, so that the check of the names at the end catches it in any answer.
  const viewTables = ['core.units', 'core.history', 'core.members']
  const viewsPath = `/api/t/${company.slug}/views`
  const viewState = { q: '', sort: 'name', hidden: [], pageSize: 50, f: {} }
  const viewsOf = async (api: APIRequestContext, table: string) => {
    const response = await api.get(`${viewsPath}?table=${table}`)
    expect(response.status(), table).toBe(200)

    return (await response.json()) as { items: { id: string }[]; last: string | null }
  }
  const carlaViews: { table: string; id: string }[] = []
  for (const table of viewTables) {
    const response = await carla.post(viewsPath, {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
      data: { table, name: 'Vista de Carla Sur', state: { ...viewState, q: 'Carla Sur' } },
    })
    expect(response.status(), table).toBe(201)
    carlaViews.push({ table, id: ((await response.json()) as { id: string }).id })
  }

  // Reads, with every unit as the route's unit and as the target of a move.
  for (const route of tenantRoutes.filter(({ method }) => method === 'GET' || method === 'HEAD')) {
    const paths = new Set(
      [...inside, ...outside].flatMap((unit) =>
        [...inside, ...outside].map((target) => `${filled(route.path, unit)}?parentId=${target}`),
      ),
    )
    for (const path of paths) {
      const response = await admin.fetch(path, { method: route.method })
      answers.push({ asked: `${route.method} ${path}`, body: await response.text() })
    }
  }
  // Writes, only on what lies outside the branch: every one is refused with 403, the permission, never another
  // refusal. The body is the one that would be valid for a caller who may: the check comes after the validation.
  // A write route with no body here fails the test, so a new one is never skipped.
  // The four of the saved views, which any member uses on their own, are asked apart, below. They are named one by one, so
  // that a fifth one fails like any other new route.
  const viewWrites = [
    'POST /api/t/:slug/views',
    'PATCH /api/t/:slug/views/last',
    'PATCH /api/t/:slug/views/:id',
    'DELETE /api/t/:slug/views/:id',
  ]
  const allWrites = tenantRoutes.filter(({ method }) => method !== 'GET' && method !== 'HEAD')
  const isViewWrite = ({ method, path }: { method: string; path: string }) =>
    viewWrites.includes(`${method} ${path}`)
  expect(allWrites.filter(isViewWrite), 'a views route is gone').toHaveLength(viewWrites.length)
  // Ticket #411: those of the invitations answer an outside branch as if there were nothing, not with the 403. They are
  // named one by one, and asked in their own test below. So do those of the accesses of a person (ticket #413) or of an
  // invitation (#692) and the removal of a person (#414), asked in company-accesses.e2e.ts of the core.
  const notFoundWrites = [
    'POST /api/t/:slug/invitations',
    'POST /api/t/:slug/invitations/:id/renew',
    'POST /api/t/:slug/invitations/:id/cancel',
    'POST /api/t/:slug/invitations/:invitationId/accesses',
    'PATCH /api/t/:slug/invitations/:invitationId/accesses/:id',
    'POST /api/t/:slug/invitations/:invitationId/accesses/:id/remove',
    'POST /api/t/:slug/people/:personId/accesses',
    'PATCH /api/t/:slug/people/:personId/accesses/:id',
    'POST /api/t/:slug/people/:personId/accesses/:id/remove',
    'POST /api/t/:slug/people/:id/remove',
  ]
  // Ticket #768: leaving is each member's own, whatever their branch, and names nobody; leave-company.int.test.ts asks it.
  // Ticket #829: whoever may add in any branch may ask for more; ask-for-company.int.test.ts asks it, and who is named.
  const askedApart = [...notFoundWrites, 'POST /api/t/:slug/leave', 'POST /api/t/:slug/requests']
  const writes = allWrites.filter(
    (route) => !isViewWrite(route) && !askedApart.includes(`${route.method} ${route.path}`),
  )
  const validBody = (
    route: { method: string; path: string },
    {
      unit,
      other,
      marks,
    }: { unit: string; other: string; marks: { move: string; deactivate: string } },
  ): object | undefined =>
    (<Record<string, object>>{
      'PATCH /api/t/:slug/': { name: `Otra ${random()}` },
      'POST /api/t/:slug/transfer': { userId: unit },
      'POST /api/t/:slug/units': { parentId: unit, name: `Fuera ${random()}`, kind: 'Área' },
      'PATCH /api/t/:slug/units/:id': { name: `Otra ${random()}` },
      'POST /api/t/:slug/units/:id/move': { parentId: other, previewMark: marks.move },
      'POST /api/t/:slug/units/:id/deactivate': { previewMark: marks.deactivate },
      'POST /api/t/:slug/units/:id/reactivate': {},
      // These read no body; the empty JSON one gets a request with no Origin past the CSRF check.
      'POST /api/t/:slug/first-steps/confirm': {},
      'POST /api/t/:slug/first-steps/confirm-structure': {},
      'POST /api/t/:slug/history/:id/undo': {},
    })[`${route.method} ${route.path}`]
  // The marks of real previews, asked by the owner: the request is valid in everything but who sends it. The root
  // cannot be moved or deactivated by anyone, so it has no preview and keeps a placeholder mark.
  const markOf = async (path: string, unit: string) => {
    if (unit === company.id) return 'mark'
    const response = await owner.get(path)
    expect(response.status(), path).toBe(200)

    return ((await response.json()) as { previewMark: string }).previewMark
  }
  const marksOf = async (unit: string, other: string) => ({
    move: await markOf(`/api/t/${company.slug}/units/${unit}/move-preview?parentId=${other}`, unit),
    deactivate: await markOf(`/api/t/${company.slug}/units/${unit}/deactivate-preview`, unit),
  })
  for (const route of writes)
    expect(
      validBody(route, {
        unit: company.id,
        other: tree.sedeNorte,
        marks: { move: '', deactivate: '' },
      }),
      `no valid body for ${route.method} ${route.path}`,
    ).toBeDefined()
  // The id in the undo's path is of a history entry, not of a unit: it is asked apart, below.
  const undo = writes.find(({ path }) => path.endsWith('/history/:id/undo'))
  expect(undo, 'no undo route among the writes').toBeDefined()
  for (const route of writes.filter((write) => write !== undo)) {
    for (const unit of outside) {
      const path = filled(route.path, unit)
      // A legal new parent for a move: never the unit itself, its current parent (the root for Sede Sur and Finanzas,
      // Sede Sur for Almacén Sur) nor one of its descendants. Finanzas has none inside and Sede Sur is no parent of it.
      const other = unit === tree.finanzas ? tree.sedeSur : tree.finanzas
      const marks = await marksOf(unit, other)
      const response = await admin.fetch(path, {
        method: route.method,
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        data: validBody(route, { unit, other, marks }),
      })
      await expectProblem(response, { status: 403, code: 'companies.forbidden' })
      answers.push({
        asked: `${route.method} ${path}`,
        body: JSON.stringify(await response.json()),
      })
    }
  }

  // The move again with the target INSIDE the branch: the caller manages the target, so only the check of the unit
  // being moved can refuse it. An outside target alone would let a dropped check of the unit pass unseen.
  const move = writes.find(({ path }) => path.endsWith('/move'))
  expect(move, 'no move route among the writes').toBeDefined()
  for (const unit of outside.filter((id) => id !== company.id)) {
    const path = filled(move?.path ?? '', unit)
    const marks = await marksOf(unit, tree.almacenNorte)
    const response = await admin.fetch(path, {
      method: 'POST',
      headers: { 'Idempotency-Key': crypto.randomUUID() },
      data: { parentId: tree.almacenNorte, previewMark: marks.move },
    })
    await expectProblem(response, { status: 403, code: 'companies.forbidden' })
    answers.push({ asked: `POST ${path}`, body: JSON.stringify(await response.json()) })
  }

  // The undo of a real rename of each unit outside the branch, after the moves: a rename may void a preview's mark. The
  // root cannot be renamed by anyone, so it has no change to undo and is left out. An outsider authors one, so that a
  // refusal naming the author fails the check of the names; an admin does not rename their own unit and Fina has none
  // below hers, so the owner renames the other two.
  for (const unit of outside.filter((id) => id !== company.id)) {
    const author = unit === tree.almacenSur ? carla : owner
    const original = await snapshot(owner, company.slug)
    const renamed = await unitsApi(author, company.slug).update(unit, { name: `Otra ${random()}` })
    expect(renamed.status()).toBe(200)
    const { changes } = (await renamed.json()) as { changes: { id: string }[] }
    const path = filled(undo?.path ?? '', changes[0]?.id ?? '')
    const changed = await snapshot(owner, company.slug)
    const response = await admin.post(path, { data: {} })
    await expectProblem(response, { status: 403, code: 'companies.forbidden' })
    answers.push({ asked: `POST ${path}`, body: JSON.stringify(await response.json()) })
    expect(await snapshot(owner, company.slug), path).toEqual(changed)
    // The same request by who may is done, so only the sender refused it; it also puts the name back.
    expect((await owner.post(path, { data: {} })).status(), path).toBe(200)
    expect(await snapshot(owner, company.slug), path).toEqual(original)
  }

  // The saved views (ticket #356, E5). Every answer the admin gets is kept for the check of the names.
  const askViews = async (asked: string, data?: object) => {
    const [method = '', path = ''] = asked.split(' ')
    const response = await admin.fetch(path, {
      method,
      ...(method === 'POST' && { headers: { 'Idempotency-Key': crypto.randomUUID() } }),
      ...(data && { data }),
    })
    const body = await response.text()
    answers.push({ asked, body })

    return { response, status: response.status(), body }
  }
  const missingView = '01940000-0000-7000-8000-000000000999'
  for (const { table, id: carlaView } of carlaViews) {
    const listed = async () => {
      const { status, body } = await askViews(`GET ${viewsPath}?table=${table}`)
      expect(status, table).toBe(200)

      return JSON.parse(body) as { items: object[]; last: string | null }
    }
    const carlaBefore = await viewsOf(carla, table)
    expect(carlaBefore.items, table).toEqual([
      { id: carlaView, name: 'Vista de Carla Sur', state: { ...viewState, q: 'Carla Sur' } },
    ])
    expect(await listed(), table).toMatchObject({ items: [], last: null })

    // The four routes on the admin's own view: a member like any other.
    const newView = { table, name: 'Mis almacenes', state: viewState }
    const created = await askViews(`POST ${viewsPath}`, newView)
    expect(created.status, table).toBe(201)
    const { id: ownView } = JSON.parse(created.body) as { id: string }
    const ownPath = `${viewsPath}/${ownView}`
    const renamed = { id: ownView, name: 'Mis oficinas', state: { ...viewState, pageSize: 25 } }
    const updated = await askViews(`PATCH ${ownPath}`, { name: renamed.name, state: renamed.state })
    expect(updated.status, table).toBe(200)
    expect(JSON.parse(updated.body), table).toEqual(renamed)
    const used = await askViews(`PATCH ${viewsPath}/last`, { table, view: ownView })
    expect(used.status, table).toBe(204)
    expect(await listed(), table).toMatchObject({ items: [renamed], last: ownView })

    // Carla's view, asked by its real id, answers what an id that does not exist does.
    for (const { method, data } of [
      { method: 'PATCH', data: { name: 'Ajena' } },
      { method: 'PATCH', data: { state: viewState } },
      { method: 'DELETE', data: {} },
    ]) {
      const foreign = await askViews(`${method} ${viewsPath}/${carlaView}`, data)
      const missing = await askViews(`${method} ${viewsPath}/${missingView}`, data)
      await expectProblem(foreign.response, { status: 404, code: 'companies.view_not_found' })
      expect(foreign.status, `${method} ${table}`).toBe(missing.status)
      expect(foreign.body, `${method} ${table}`).toBe(missing.body)
    }
    expect(await viewsOf(carla, table), table).toEqual(carlaBefore)

    // Last, the deletion, only of the admin's own. The empty JSON body gets it past the CSRF check with no Origin.
    expect((await askViews(`DELETE ${ownPath}`, {})).status, table).toBe(204)
    expect(await listed(), table).toMatchObject({ items: [], last: null })
    expect(await viewsOf(carla, table), table).toEqual(carlaBefore)
  }

  // The branch's own people do come through, so the routes were really read.
  expect(answers.some(({ body }) => body.includes('Dani Norte'))).toBe(true)
  for (const { asked, body } of answers)
    for (const { name } of outsiders) expect(body, asked).not.toContain(name)
})

// The project's baseURL, for contexts made by hand, which do not inherit it.
function baseUrl() {
  const { baseURL } = test.info().project.use
  return baseURL ? { baseURL } : {}
}
