import { type APIRequestContext, expect, request, test } from '@playwright/test'
import { FAKE_VALID_CODE, newEmail } from '../../../../../e2e/support/acceptance-support'

// Ticket #73: the units API as a signed-in person calls it, «Northwind Logistics» made through it by its owner, and
// what no endpoint writes yet (the roles of other people, an inactive unit) written into the local databases.

// Relative to apps/api, where Playwright runs: the local database the suite's wrangler dev serves.
const PERSIST = '.wrangler/e2e'
const WRANGLER = 'node_modules/wrangler/bin/wrangler.js'
// Node's modules through a non-literal import: this tsconfig has the Workers types, not Node's.
const CHILD_PROCESS: string = 'node:child_process'
const PROCESS: string = 'node:process'
type ChildProcess = {
  execFileSync: (file: string, args: string[], options: { encoding: 'utf8' }) => string
}
export const isStaging = Boolean(process.env.E2E_BASE_URL)
const AT = '2026-12-20T00:00:00.000Z'
const random = () => crypto.randomUUID().slice(0, 8)

type Company = { id: string; slug: string; name: string }
type Role = 'owner' | 'admin' | 'member' | 'viewer'
type UnitRow = {
  id: string
  parentId: string | null
  name: string
  kind: string
  isActive: boolean
  admins?: unknown
}
type Tree = Record<
  'sedeNorte' | 'almacenNorte' | 'oficinaNorte' | 'sedeSur' | 'almacenSur' | 'finanzas',
  string
>

export async function sql(database: 'global-local' | 'shard-1-local', command: string) {
  const { execFileSync }: ChildProcess = await import(CHILD_PROCESS)
  const { execPath }: { execPath: string } = await import(PROCESS)
  execFileSync(
    execPath,
    [WRANGLER, 'd1', 'execute', database, '--local', '--persist-to', PERSIST, '--command', command],
    { encoding: 'utf8' },
  )
}

// The project's baseURL, for contexts made by hand, which do not inherit it.
function baseUrl() {
  const { baseURL } = test.info().project.use
  return baseURL ? { baseURL } : {}
}

async function signedIn(email = newEmail()) {
  const api = await request.newContext({ ...baseUrl(), ignoreHTTPSErrors: true })
  const response = await api.post('/api/sessions', { data: { email, code: FAKE_VALID_CODE } })
  expect(response.status()).toBe(201)

  return api
}

export async function expectProblem(
  response: { status(): number; json(): Promise<unknown> },
  { status, code }: { status: number; code: string },
) {
  expect(response.status()).toBe(status)
  expect(await response.json()).toMatchObject({ code })
}

const unitsPath = (slug: string, path = '') => `/api/t/${slug}/units${path}`

// The units API of a company, for the person signed in on `api`.
export function unitsApi(api: APIRequestContext, slug: string) {
  return {
    list: () => api.get(unitsPath(slug)),
    // A fresh Idempotency-Key each time, unless the caller passes one (a retry).
    create: (data: Record<string, unknown>, key: string = crypto.randomUUID()) =>
      api.post(unitsPath(slug), { headers: { 'Idempotency-Key': key }, data }),
    update: (id: string, data: Record<string, unknown>) =>
      api.patch(unitsPath(slug, `/${id}`), { data }),
    move: (id: string, parentId: string) =>
      api.post(unitsPath(slug, `/${id}/move`), { data: { parentId } }),
    preview: (id: string, parentId: string) =>
      api.get(unitsPath(slug, `/${id}/move-preview?parentId=${parentId}`)),
    access: (id: string) => api.get(unitsPath(slug, `/${id}/access`)),
    // What deactivating a unit changes: the units that stop giving access and the people who lose it.
    deactivatePreview: (id: string) => api.get(unitsPath(slug, `/${id}/deactivate-preview`)),
    deactivate: (id: string) => api.post(unitsPath(slug, `/${id}/deactivate`), { data: {} }),
    reactivate: (id: string) => api.post(unitsPath(slug, `/${id}/reactivate`), { data: {} }),
  }
}

// The company's own context: its name and the role of the person, what every company page asks first.
export const context = (api: APIRequestContext, slug: string) => api.get(`/api/t/${slug}/`)

export async function units(api: APIRequestContext, slug: string) {
  const response = await api.get(unitsPath(slug))
  expect(response.status()).toBe(200)

  return ((await response.json()) as { items: UnitRow[] }).items
}

// The tree as a comparable snapshot: who is where, with which name and kind, and whether it is active.
export async function snapshot(api: APIRequestContext, slug: string) {
  return (await units(api, slug))
    .map(({ id, parentId, name, kind, isActive }) => ({ id, parentId, name, kind, isActive }))
    .sort((a, b) => a.id.localeCompare(b.id))
}

export async function made(
  api: APIRequestContext,
  data: { slug: string } & Record<string, unknown>,
) {
  const { slug, ...body } = data
  const response = await unitsApi(api, slug).create(body)
  expect(response.status()).toBe(201)

  return ((await response.json()) as { id: string }).id
}

export async function ownCompany(name: string) {
  const owner = await signedIn()
  const response = await owner.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { name, slug: `e2e-${random()}`, defaultLanguage: 'es', userName: 'Ana' },
  })
  expect(response.status()).toBe(201)

  return { owner, company: (await response.json()) as Company }
}

export async function ownNorthwind() {
  const { owner, company } = await ownCompany('Northwind Logistics')
  const { slug } = company
  const sedeNorte = await made(owner, {
    slug,
    parentId: company.id,
    name: 'Sede Norte',
    kind: 'Sede',
  })
  const sedeSur = await made(owner, { slug, parentId: company.id, name: 'Sede Sur', kind: 'Sede' })
  const tree: Tree = {
    sedeNorte,
    almacenNorte: await made(owner, {
      slug,
      parentId: sedeNorte,
      name: 'Almacén Norte',
      kind: 'Área',
    }),
    oficinaNorte: await made(owner, {
      slug,
      parentId: sedeNorte,
      name: 'Oficina Norte',
      kind: 'Área',
    }),
    sedeSur,
    almacenSur: await made(owner, { slug, parentId: sedeSur, name: 'Almacén Sur', kind: 'Área' }),
    finanzas: await made(owner, { slug, parentId: company.id, name: 'Finanzas', kind: 'Equipo' }),
  }

  return { owner, company, tree }
}

// Another person of the company with these roles, written into the local databases, signed in.
export async function addMember(company: Company, roles: { role: Role; unitId: string }[]) {
  return (await addNamedMember(company, { roles, name: 'Bea' })).api
}

// The same, with the name the person shows with in the company, and their member id.
export async function addNamedMember(
  company: Company,
  { roles, name }: { roles: { role: Role; unitId: string }[]; name: string },
) {
  const email = newEmail()
  const api = await signedIn(email)
  const { id: userId } = (await (await api.get('/api/me')).json()) as { id: string }
  const memberId = crypto.randomUUID()
  await sql(
    'global-local',
    `INSERT INTO core_memberships (id, tenant_id, user_id, status, main_role, created_at, updated_at, updated_by) VALUES ('${memberId}', '${company.id}', '${userId}', 'active', NULL, '${AT}', '${AT}', '${userId}')`,
  )
  await sql(
    'shard-1-local',
    [
      `INSERT INTO core_members (id, tenant_id, user_id, status, name, email, avatar_key, alt_key, copied_at, created_at, updated_at, updated_by) VALUES ('${memberId}', '${company.id}', '${userId}', 'active', '${name}', '${email}', NULL, NULL, '${AT}', '${AT}', '${AT}', '${userId}')`,
      ...roles.map(
        ({ role, unitId }) =>
          `INSERT INTO core_assignments (id, tenant_id, member_id, role_key, unit_id, created_at) VALUES ('${crypto.randomUUID()}', '${company.id}', '${memberId}', '${role}', '${unitId}', '${AT}')`,
      ),
    ].join('; '),
  )

  return { api, memberId }
}
