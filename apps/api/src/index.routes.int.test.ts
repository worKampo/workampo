import { exports } from 'cloudflare:workers'
import { newIp } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { app } from './index'
import { createCompany, newSession, ORIGIN } from './index.test-support'

// docs/process/code-conventions.md, "API URLs and contracts" (ADR-0098): the rows marked "check".

const METHODS = ['GET', 'POST', 'PATCH', 'DELETE']
const BINARY_SINGLETONS = ['logo', 'avatar']
// Last segments that name a thing rather than a collection: singletons, aliases, collection reads
// (`availability` checks a slug, `address` gives what surrounds one; `access`, `move-preview` and `deactivate-preview` read one unit;
// `last` is the view a person used last).
const SINGLETONS_AND_ALIASES = [
  'me',
  'current',
  'availability',
  'address',
  'access',
  'move-preview',
  'deactivate-preview',
  'last',
  'limit',
  ...BINARY_SINGLETONS,
]
// Collections whose name does not end in s: `people` is a plural, and a company's `history` is its list of entries
// (ADR-0098, Update 2026-12-23).
const COLLECTIONS = ['people', 'history']
// Action verbs (ADR-0098 point 8, methods and actions), POST only; listed, since a verb may end in s (enable-writes).
const ACTIONS = [
  'resend',
  'move',
  'deactivate',
  'reactivate',
  'enable-writes',
  'accept',
  'open',
  'undo',
  'renew',
  'cancel',
  'remove',
  'transfer',
  'leave',
  'confirm',
  'confirm-structure',
]
const PARAM_EXCEPTIONS = [':slug', ':token', ':provider']
const SEGMENT = /^([a-z0-9]+(-[a-z0-9]+)*|:[a-z][a-zA-Z]*)$/

// Routes whose URL someone else fixes, so the shape rules do not apply.
const EXCEPTIONS: Record<string, string> = {
  'GET /api/sessions/google': 'a browser navigation that starts the Google redirect',
  'GET /api/sessions/google/callback': 'the redirect URI registered with Google',
  'GET /api/sessions/google/fake-consent': "the fake provider's consent page, local bundle only",
  'POST /api/webhooks/:provider': 'each provider calls the URL we register with it',
}

// Reachable without a session: they are how a person gets one.
const PUBLIC_ROUTES = [
  'POST /api/sign-in-codes',
  'POST /api/sessions',
  'POST /api/invitations/open',
  'GET /api/sessions/google',
  'GET /api/sessions/google/callback',
  'GET /api/sessions/google/fake-consent',
]

const CREATE_EXEMPT: Record<string, string> = {
  'POST /api/sign-in-codes': 'a new code each time is the intent; a retry only sends another',
  'POST /api/sessions': 'a retried sign-in opens one more session, which expires on its own',
}

// A valid body per creating POST, so the 400 comes from the missing key and not from the body.
const CREATE_BODIES: Record<string, unknown> = {
  'POST /api/companies': {
    name: 'Northwind Logistics',
    slug: 'northwind-contract',
    defaultLanguage: 'es',
    userName: 'Ana',
  },
  'POST /api/requests': { key: 'core.max-owned', asked: 10 },
  'POST /api/t/:slug/units': { parentId: crypto.randomUUID(), name: 'Almacén Este', kind: 'Área' },
  'POST /api/t/:slug/views': {
    table: 'core.units',
    name: 'Mis almacenes',
    state: { q: '', sort: 'name', pageSize: 50, hidden: [], f: {} },
  },
  'POST /api/t/:slug/invitations': {
    items: [{ email: 'ana@northwind.example', roleKey: 'member', unitId: crypto.randomUUID() }],
  },
  'POST /api/t/:slug/invitations/:invitationId/accesses': {
    unitId: crypto.randomUUID(),
    roleKey: 'member',
  },
  'POST /api/t/:slug/requests': { key: 'core.max-places', asked: 300 },
  'POST /api/t/:slug/people/:personId/accesses': {
    unitId: crypto.randomUUID(),
    roleKey: 'member',
  },
}

// Middleware registers method ALL or a wildcard; Hono leaves a trailing slash on mounted roots.
const ROUTES = [
  ...new Set(
    app.routes
      .filter((route) => route.method !== 'ALL' && !route.path.includes('*'))
      .filter((route) => route.path.startsWith('/api/'))
      .map((route) => `${route.method} ${route.path.replace(/\/$/, '')}`),
  ),
]

const isTenantPath = (path: string) => /^\/api\/t\/:slug(\/|$)/.test(path)
// A collection: plural, and neither an action nor a singleton (a verb may end in s).
const isCollection = (segment: string) =>
  COLLECTIONS.includes(segment) ||
  (segment.endsWith('s') && !ACTIONS.includes(segment) && !SINGLETONS_AND_ALIASES.includes(segment))

function brokenRules(route: string): string[] {
  const [method = '', path = ''] = route.split(' ')
  const tenant = isTenantPath(path)
  const segments = path
    .slice(tenant ? '/api/t/:slug'.length : '/api'.length)
    .split('/')
    .filter(Boolean)
  const last = segments.at(-1) ?? ''
  const lastIsAction = ACTIONS.includes(last)
  const lastIsName = lastIsAction || SINGLETONS_AND_ALIASES.includes(last)
  const broken: string[] = []

  if (!(METHODS.includes(method) || (method === 'PUT' && BINARY_SINGLETONS.includes(last))))
    broken.push('method')
  if (!segments.every((segment) => SEGMENT.test(segment))) broken.push('segment spelling')
  const alternates = segments.every((segment, index) => {
    if (index === segments.length - 1 && lastIsName) return true
    if (index % 2 === 1) return segment.startsWith(':')

    return !segment.startsWith(':') && isCollection(segment)
  })
  if (!alternates) broken.push('collection and :param alternate; a non-plural literal only last')
  if (lastIsAction && method !== 'POST') broken.push('an action only with POST')
  const params = segments.filter((segment) => segment.startsWith(':'))
  if (tenant && params.length > 2) broken.push('at most two params after /api/t/:slug')
  // By position in the path: a param that ends the path or comes before an action or singleton
  // names the item (:id); one followed by a child collection names a parent (:<x>Id).
  const paramsNamed = segments.every((segment, index) => {
    if (!segment.startsWith(':') || PARAM_EXCEPTIONS.includes(segment)) return true
    const next = segments[index + 1]
    const namesItem =
      next === undefined || ACTIONS.includes(next) || SINGLETONS_AND_ALIASES.includes(next)

    return namesItem ? segment === ':id' : /^:[a-z][a-zA-Z]*Id$/.test(segment)
  })
  if (!paramsNamed) broken.push('an item param :id, a parent param :<x>Id')
  if (!tenant && segments[0] === 'companies' && segments[1]?.startsWith(':'))
    broken.push('no /api/companies/:x on the app Worker')
  if (!tenant && segments.includes(':slug')) broken.push(':slug only in /api/t/:slug')

  return broken
}

function concreteUrl(route: string, slug: string) {
  const path = (route.split(' ')[1] ?? '')
    .replace(':slug', slug)
    .replace(/:\w+/g, () => crypto.randomUUID())

  return `${ORIGIN}${path}`
}

function call(
  route: string,
  {
    slug,
    token,
    body = {},
    headers = {},
  }: {
    slug: string
    token?: string
    body?: unknown
    headers?: Record<string, string>
  },
) {
  const method = route.split(' ')[0] ?? 'GET'
  const hasBody = !['GET', 'DELETE'].includes(method)

  return exports.default.fetch(concreteUrl(route, slug), {
    method,
    headers: {
      Origin: ORIGIN,
      'CF-Connecting-IP': newIp(),
      ...(hasBody && { 'Content-Type': 'application/json' }),
      ...(token && { Cookie: `__Host-session=${token}` }),
      ...headers,
    },
    ...(hasBody && { body: JSON.stringify(body) }),
  })
}

async function answer(response: Response) {
  return {
    status: response.status,
    contentType: response.headers.get('Content-Type'),
    cacheControl: response.headers.get('Cache-Control'),
    nosniff: response.headers.get('X-Content-Type-Options'),
    body: await response.json().catch(() => null),
  }
}

const problem = (status: number) => ({
  status,
  contentType: expect.stringContaining('application/problem+json'),
  cacheControl: 'no-store',
  nosniff: 'nosniff',
  body: { type: 'about:blank', title: expect.any(String), status, code: expect.any(String) },
})

describe('every API route', () => {
  it('follows the URL and method rules', () => {
    const broken = ROUTES.filter((route) => !(route in EXCEPTIONS))
      .map((route) => ({ route, broken: brokenRules(route) }))
      .filter(({ broken }) => broken.length > 0)

    expect(broken).toEqual([])
  })

  it('outside the public list answers 401 problem+json without a session', async () => {
    const routes = ROUTES.filter((route) => !PUBLIC_ROUTES.includes(route))
    expect(routes.length).toBeGreaterThan(0)

    for (const route of routes) {
      const response = await call(route, { slug: 'any-company' })

      expect({ route, ...(await answer(response)) }).toEqual({ route, ...problem(401) })
    }
  })

  it('under /api/t/:slug answers 404 problem+json to a session that is not a member', async () => {
    const slug = await createCompany(await newSession())
    const stranger = await newSession()
    const routes = ROUTES.filter((route) => isTenantPath(route.split(' ')[1] ?? ''))
    expect(routes.length).toBeGreaterThan(0)

    for (const route of routes) {
      const response = await call(route, { slug, token: stranger })

      expect({ route, ...(await answer(response)) }).toEqual({ route, ...problem(404) })
    }
  })

  it('that creates answers 400 problem+json without Idempotency-Key', async () => {
    const owner = await newSession()
    const slug = await createCompany(owner)
    const routes = ROUTES.filter((route) => {
      const [method, path = ''] = route.split(' ')

      return (
        method === 'POST' && isCollection(path.split('/').at(-1) ?? '') && !(route in CREATE_EXEMPT)
      )
    })
    expect(routes).toEqual(Object.keys(CREATE_BODIES))

    for (const route of routes) {
      const response = await call(route, { slug, token: owner, body: CREATE_BODIES[route] })

      expect({ route, ...(await answer(response)) }).toEqual({ route, ...problem(400) })
    }
  })
})

it('the route check itself tells nested collections and actions apart', () => {
  for (const ok of [
    'GET /api/t/:slug/units/:id',
    'GET /api/t/:slug/units/:unitId/members',
    'GET /api/t/:slug/units/:unitId/members/:id',
    'POST /api/t/:slug/units/:id/enable-writes',
    'GET /api/t/:slug/permissions',
  ])
    expect(brokenRules(ok), ok).toEqual([])

  expect(brokenRules('GET /api/t/:slug/units/:id/enable-writes')).toContain(
    'an action only with POST',
  )
  expect(brokenRules('GET /api/t/:slug/units/:id/members')).toContain(
    'an item param :id, a parent param :<x>Id',
  )
  expect(brokenRules('POST /api/t/:slug/enable-writes/:id/members')).toContain(
    'collection and :param alternate; a non-plural literal only last',
  )
})
