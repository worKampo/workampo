import { type APIRequestContext, expect, type Page, request, test } from '@playwright/test'
import {
  FAKE_VALID_CODE,
  newEmail,
  signInWithCode,
} from '../../../../../e2e/support/acceptance-support'

// Ticket #73, Empresa › Estructura. The company and its units are made through the API as their owner would;
// the roles of other people are written into the local shard, as no screen gives roles yet.

// The web suite's wrangler dev runs from apps/api on its own state (apps/web/playwright.config.ts); Playwright's
// cwd is apps/web.
const API_DIR = '../api'
const PERSIST = '.wrangler/e2e-web'
const WRANGLER = 'node_modules/wrangler/bin/wrangler.js'
// Node's modules through a non-literal import: this tsconfig has no Node types.
const CHILD_PROCESS: string = 'node:child_process'
const PROCESS: string = 'node:process'
type ChildProcess = {
  execFileSync: (file: string, args: string[], options: { encoding: 'utf8'; cwd: string }) => string
}
const AT = '2026-12-20T00:00:00.000Z'
// The shard copy of a person never goes back (#455): a copy dated in the future keeps the name written here.
const COPIED_AT = '9999-12-31T00:00:00.000Z'

export const isStaging = Boolean(process.env.E2E_BASE_URL)
export const CODE = /[BCDFGHJKLMNPRSTVWXYZ]{3}-[0-9]{4}/

export type Company = { id: string; slug: string; name: string }
type Tree = Record<
  'sedeNorte' | 'almacenNorte' | 'oficinaNorte' | 'sedeSur' | 'almacenSur' | 'finanzas',
  string
>
type UnitRow = { id: string; parentId: string | null; name: string; code: string | null }

const random = () => crypto.randomUUID().slice(0, 8)

// The project's baseURL, for contexts made by hand, which do not inherit it.
export function baseUrl() {
  const { baseURL } = test.info().project.use
  return baseURL ? { baseURL } : {}
}

async function sql(database: 'global-local' | 'shard-1-local', command: string) {
  const { execFileSync }: ChildProcess = await import(CHILD_PROCESS)
  const { execPath }: { execPath: string } = await import(PROCESS)
  execFileSync(
    execPath,
    [WRANGLER, 'd1', 'execute', database, '--local', '--persist-to', PERSIST, '--command', command],
    { encoding: 'utf8', cwd: API_DIR },
  )
}

export async function createUnit(
  api: APIRequestContext,
  { slug, ...body }: { slug: string; parentId: string; name: string; kind: string },
) {
  const response = await api.post(`/api/t/${slug}/units`, {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: body,
  })
  expect(response.status()).toBe(201)

  return ((await response.json()) as { id: string }).id
}

export async function units(api: APIRequestContext, slug: string) {
  const response = await api.get(`/api/t/${slug}/units`)
  expect(response.status()).toBe(200)

  return ((await response.json()) as { items: UnitRow[] }).items
}

// A new account, named Ana, that creates «Northwind Logistics» and owns it; with the tree of the examples unless
// `empty`. The page is signed in as Ana.
export async function ownNorthwind(page: Page, { empty = false } = {}) {
  await signInWithCode(page, newEmail())
  const slug = `e2e-northwind-${random()}`
  const response = await page.request.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { name: 'Northwind Logistics', slug, defaultLanguage: 'es', userName: 'Ana' },
  })
  expect(response.status()).toBe(201)
  const company = (await response.json()) as Company
  if (empty) return { company, tree: undefined }

  const api = page.request
  const sedeNorte = await createUnit(api, {
    slug,
    parentId: company.id,
    name: 'Sede Norte',
    kind: 'Sede',
  })
  const tree: Tree = {
    sedeNorte,
    almacenNorte: await createUnit(api, {
      slug,
      parentId: sedeNorte,
      name: 'Almacén Norte',
      kind: 'Área',
    }),
    oficinaNorte: await createUnit(api, {
      slug,
      parentId: sedeNorte,
      name: 'Oficina Norte',
      kind: 'Área',
    }),
    sedeSur: await createUnit(api, { slug, parentId: company.id, name: 'Sede Sur', kind: 'Sede' }),
    almacenSur: '',
    finanzas: await createUnit(api, {
      slug,
      parentId: company.id,
      name: 'Finanzas',
      kind: 'Equipo',
    }),
  }
  tree.almacenSur = await createUnit(api, {
    slug,
    parentId: tree.sedeSur,
    name: 'Almacén Sur',
    kind: 'Área',
  })

  return { company, tree }
}

// People of the company with one role on one unit each, written into the local databases. Their emails, to sign
// in with.
export async function addPeople(
  company: Company,
  people: { name: string; role: 'owner' | 'admin' | 'member' | 'viewer'; unitId: string }[],
) {
  const rows = []
  for (const person of people) {
    const email = newEmail()
    const api = await request.newContext({ ...baseUrl(), ignoreHTTPSErrors: true })
    expect(
      (await api.post('/api/sessions', { data: { email, code: FAKE_VALID_CODE } })).status(),
    ).toBe(201)
    const { id: userId } = (await (await api.get('/api/me')).json()) as { id: string }
    await api.dispose()
    rows.push({ ...person, email, userId, memberId: crypto.randomUUID() })
  }
  await sql(
    'global-local',
    rows
      .map(
        (row) =>
          `INSERT INTO core_user_membership (id, tenant_id, user_id, status, main_role, created_at, updated_at, updated_by) VALUES ('${row.memberId}', '${company.id}', '${row.userId}', 'active', NULL, '${AT}', '${AT}', '${row.userId}')`,
      )
      .join('; '),
  )
  await sql(
    'shard-1-local',
    rows
      .flatMap((row) => [
        `INSERT INTO core_member (id, tenant_id, user_id, status, name, email, avatar_key, alt_key, copied_at, created_at, updated_at, updated_by) VALUES ('${row.memberId}', '${company.id}', '${row.userId}', 'active', '${row.name}', '${row.email}', NULL, NULL, '${COPIED_AT}', '${AT}', '${AT}', '${row.userId}')`,
        `INSERT INTO core_member_access (id, tenant_id, member_id, role_key, unit_id, created_at) VALUES ('${crypto.randomUUID()}', '${company.id}', '${row.memberId}', '${row.role}', '${row.unitId}', '${AT}')`,
      ])
      .join('; '),
  )

  return rows.map((row) => row.email)
}

// An inactive unit alone, written into the database: the state a screen test starts from.
export async function deactivate(company: Company, unitId: string) {
  await sql(
    'shard-1-local',
    `UPDATE core_unit SET is_active = 0 WHERE tenant_id = '${company.id}' AND id = '${unitId}'`,
  )
}
