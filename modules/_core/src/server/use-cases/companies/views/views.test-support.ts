import { env } from 'cloudflare:workers'
import { createApp } from '@workampo/server/http/create-app'
import { newIp } from '@workampo/server/testing/api-requests'
import { expect } from 'vitest'
import { coreLimits } from '#module'
import { changeLimitTo } from '../../_shared/read-limit/read-limit.test-support'
import { coreApi } from '../../contract'
import { parseCoreEnv } from '../../env'
import { ORIGIN } from '../creation/create-company/create-company.test-support'
import { type Company, ownCompany } from '../units/units.test-support'

// Ticket #356: the saved views of each person (`/api/t/:slug/views`), as a browser calls them.

export const UNITS = 'core.units'
export const HISTORY = 'core.history'

export type ViewState = {
  q: string
  sort: string
  hidden: string[]
  pageSize: number
  f: Record<string, string[]>
}
export type View = { id: string; name: string; state: ViewState }
export type ViewsList = { items: View[]; last: string | null; full: boolean }

export const stateOf = (over: Partial<ViewState> = {}): ViewState => ({
  q: '',
  sort: 'name',
  hidden: [],
  pageSize: 50,
  f: { kind: ['Almacén'] },
  ...over,
})

export const newKey = () => crypto.randomUUID()

type Call = { method?: string; path?: string; body?: unknown; key?: string | null }
// The numbers a test sets: how many views a table keeps in the company, how many changes the company makes.
type Limits = { cap?: number; changes?: number }

export function viewsApi(
  { token, slug }: { token: string | null; slug: string },
  { changes }: Pick<Limits, 'changes'> = {},
) {
  const app = createApp({ parseEnv: parseCoreEnv, routes: coreApi, pages: [] })
  const bindings = Object.assign(
    {},
    env,
    changes !== undefined && { RATE_LIMIT_CHANGES_PER_COMPANY: String(changes) },
  )
  const call = async ({ method = 'GET', path = '', body, key = null }: Call) =>
    app.request(
      `${ORIGIN}/api/t/${slug}/views${path}`,
      {
        method,
        headers: {
          'CF-Connecting-IP': newIp(),
          Origin: ORIGIN,
          ...(token !== null && { Cookie: `__Host-session=${token}` }),
          ...(key !== null && { 'Idempotency-Key': key }),
          ...(body !== undefined && { 'Content-Type': 'application/json' }),
        },
        ...(body !== undefined && { body: typeof body === 'string' ? body : JSON.stringify(body) }),
      },
      bindings,
    )

  return {
    call,
    list: (table: string = UNITS) => call({ path: `?table=${encodeURIComponent(table)}` }),
    // A fresh Idempotency-Key unless the caller passes one; `null` sends none.
    create: (body: unknown, key: string | null = newKey()) => call({ method: 'POST', body, key }),
    update: (id: string, body: unknown) => call({ method: 'PATCH', path: `/${id}`, body }),
    remove: (id: string) => call({ method: 'DELETE', path: `/${id}` }),
    use: (body: unknown) => call({ method: 'PATCH', path: '/last', body }),
  }
}

export type ViewsApi = ReturnType<typeof viewsApi>

// Northwind with its owner, and the owner's views API.
export async function northwindViews({ cap, ...limits }: Limits = {}) {
  const { owner, company } = await ownCompany('Northwind Logistics')
  if (cap !== undefined) await capViews(company, cap)

  return { owner, company, api: apiOf(owner, company, limits) }
}

export const capViews = (company: Company, cap: number) =>
  changeLimitTo(cap, { key: coreLimits['core.max-views'].key, tenantId: company.id })

// biome-ignore lint/complexity/useMaxParams: the person, the company and the limits read as one call.
export const apiOf = (
  person: { token: string },
  company: Company,
  limits: Pick<Limits, 'changes'> = {},
) => viewsApi({ token: person.token, slug: company.slug }, limits)

export async function listed(api: ViewsApi, table: string = UNITS) {
  const response = await api.list(table)
  expect(response.status).toBe(200)

  return response.json<ViewsList>()
}

export const namesOf = async (api: ViewsApi, table: string = UNITS) =>
  (await listed(api, table)).items.map((view) => view.name)

// A view already saved, where the test is about what comes after.
export async function savedView(
  api: ViewsApi,
  { name, table = UNITS, state = stateOf() }: { name: string; table?: string; state?: ViewState },
) {
  const response = await api.create({ table, name, state })
  expect(response.status).toBe(201)

  return response.json<View>()
}

const LONG = 50_000

// What is not a view's state: each is refused whole, when saving and when changing one.
export const INVALID_STATES: Record<string, unknown> = {
  'no state object': null,
  'a list as state': [],
  'an unknown key': { ...stateOf(), page: 2 },
  'a missing key': { q: '', sort: 'name', hidden: [], pageSize: 50 },
  'a page size the table does not offer': stateOf({ pageSize: 30 }),
  'a page size as text': { ...stateOf(), pageSize: '50' },
  'a null search': { ...stateOf(), q: null },
  'a number as order': { ...stateOf(), sort: 5 },
  'a column that is no text': { ...stateOf(), hidden: [1] },
  'filters as a list': { ...stateOf(), f: [] },
  'a filter with no list of values': { ...stateOf(), f: { kind: 'Almacén' } },
  'an oversized search': stateOf({ q: 'a'.repeat(LONG) }),
  'an oversized filter value': stateOf({ f: { kind: ['a'.repeat(LONG)] } }),
  'too many columns': stateOf({ hidden: Array.from({ length: 5000 }, (_, n) => `c${n}`) }),
}

// A body that is no JSON never reaches the route: the platform refuses it (ADR-0098).
export const refusalOf = (body: unknown) => ({
  status: 400,
  code: body === '{' ? 'api.malformed_json' : 'companies.invalid_request',
})

export const INVALID_NAMES: Record<string, unknown> = {
  'an empty name': '',
  'a blank name': ' \t ',
  'a name of 41 characters': 'a'.repeat(41),
  'a name of 41 emojis': '📦'.repeat(41),
  'a null name': null,
  'a number as name': 7,
}
