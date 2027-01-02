import { problem } from '../../../_shared/testing/_shared/render-app'
import { withViewsApi } from '../_shared/saved-views/saved-views.test-support'
import { NORTHWIND_TREE, structureApi } from '../structure/structure.page.test-support'
import { NORTHWIND } from '../workspace.route.test-support'

// Ticket #410: the people of Northwind as the API answers them.
type Row = Record<string, unknown>

const WHOLE = { id: 'root', name: 'Northwind Logistics', isRoot: true }
export const NORTE = { id: 'norte', name: 'Sede Norte', isRoot: false }
export const ALMACEN = { id: 'almacen', name: 'Almacén Norte', isRoot: false }

export const inDays = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000 - 60_000).toISOString()

const member = (name: string, over: Row = {}): Row => ({
  id: `u-${name}`,
  type: 'member',
  userId: `u-${name}`,
  name,
  email: `${name.toLowerCase()}@example.com`,
  avatarKey: null,
  status: 'active',
  access: { roleKey: 'admin', unit: NORTE },
  accesses: 1,
  hasAccessOutside: false,
  invitation: null,
  ...over,
})

export const LUCIA = member('Lucía', {
  id: 'u-Lucia',
  userId: 'u-Lucia',
  access: { roleKey: 'owner', unit: WHOLE },
})
export const ANA = member('Ana', { accesses: 2 })
export const PAU = member('Pau', { access: null, accesses: 0 })
// Ticket #411: someone invited who has not joined yet.
export const INVITED = member('eva', {
  id: 'i-eva',
  type: 'invitation',
  userId: null,
  name: null,
  email: 'eva@example.com',
  status: 'invited',
  access: { roleKey: 'member', unit: NORTE },
  invitation: {
    altKey: 'code-eva',
    expiresAt: inDays(7),
    invitedBy: { userId: 'u-Ana', name: 'Ana' },
  },
})

// An invitation as creating, reading and renewing answer it.
export const invitationOf = (name: string, over: Row = {}): Row => ({
  id: `i-${name}`,
  altKey: `code-${name}`,
  email: `${name}@example.com`,
  link: `https://app.test/invite/link-of-${name}`,
  expiresAt: inDays(7),
  createdAt: inDays(-3),
  invitedBy: { userId: 'u-Ana', name: 'Ana' },
  accesses: [{ roleKey: 'member', unit: NORTE }],
  hasOneAccess: over.accesses === undefined || (over.accesses as Row[]).length === 1,
  ...over,
})

// Someone's record: what `GET /people/:id` answers.
export const recordOf = (name: string, over: Row = {}): Row => ({
  userId: `u-${name}`,
  name,
  email: `${name.toLowerCase()}@example.com`,
  status: 'active',
  joinedAt: '2026-11-28T09:30:15.000Z',
  roles: [{ roleKey: 'admin', unit: NORTE }],
  hasOneAccess: over.roles === undefined || (over.roles as Row[]).length === 1,
  hasAccessOutside: false,
  pendingInvitations: 0,
  invitedBy: null,
  ...over,
})

export const notMember = () => problem({ status: 404, code: 'companies.not_found' })
// The network fails before any answer.
export const offline = (): Response => {
  throw new TypeError('offline')
}
export const forbidden = () => problem({ status: 403, code: 'companies.forbidden' })

const COUNTS = {
  role: { owner: 1, admin: 2, member: 3, viewer: 0, none: 0 },
  state: { active: 5, suspended: 0, invited: 1 },
}

const LIMIT = {
  perRequest: 50,
  perCompany: 40,
  windowSeconds: 3600,
  remaining: 40,
  people: { used: 5, max: null as number | null },
}

const ROLE_ACTIONS = [
  {
    action: 'core.units.manage',
    reach: { owner: 'full', admin: 'inside_only', member: 'none', viewer: 'none' },
  },
]

// `asked` keeps the query of each list asked for and `people` what each record answers. A reader with another `role`
// in the company, or of only some units (`manages`), is what the context and the tree say of them.
export function teamApi({
  items = [LUCIA, ANA],
  counts = COUNTS,
  people = {},
  role = 'owner',
  manages,
  asked = [],
  list,
  units,
  views,
  limit = {},
  limitAnswer,
  invitations,
  roleActions = () => Response.json({ items: ROLE_ACTIONS }),
}: {
  items?: Row[]
  counts?: Partial<Record<'role' | 'state', Record<string, number>>>
  people?: Record<string, () => Response>
  role?: string | null
  manages?: string[]
  asked?: URLSearchParams[]
  list?: (query: URLSearchParams) => Response
  units?: () => Response | undefined
  views?: Parameters<typeof withViewsApi>[1]
  limit?: Row
  limitAnswer?: () => Response
  // What a request about invitations answers; `path` is what comes after `/invitations`.
  invitations?: (path: string, request: Request) => Response | Promise<Response>
  // What each role can do (#732).
  roleActions?: () => Response
} = {}) {
  const tree = NORTHWIND_TREE.map((unit) => ({
    ...unit,
    manageInside: manages === undefined || manages.includes(unit.id as string),
  }))
  const rest = structureApi({ items: tree })

  return withViewsApi((request: Request) => {
    const { pathname, searchParams } = new URL(request.url)
    const [, person] = /^\/api\/t\/northwind\/people\/(.+)$/.exec(pathname) ?? []
    if (person) return people[person]?.() ?? notMember()
    const [, invited] = /^\/api\/t\/northwind\/invitations(.*)$/.exec(pathname) ?? []
    if (invited === '/limit') return limitAnswer?.() ?? Response.json({ ...LIMIT, ...limit })
    if (invited !== undefined) return invitations?.(invited, request) ?? notMember()
    if (pathname === '/api/t/northwind/')
      return Response.json({ ...NORTHWIND, role, seesPeople: true })
    if (pathname === '/api/t/northwind/units') return units?.() ?? rest(request)
    if (pathname === '/api/t/northwind/roles') return roleActions()
    if (pathname !== '/api/t/northwind/members') return rest(request)
    asked.push(searchParams)

    return list ? list(searchParams) : Response.json({ items, total: items.length, counts })
  }, views).answer
}
