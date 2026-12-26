import { problem } from '../../../_shared/testing/_shared/render-app'
import { withViewsApi } from '../_shared/saved-views/saved-views.test-support'
import { NORTHWIND_TREE, structureApi } from '../structure/structure.page.test-support'
import { NORTHWIND } from '../workspace.route.test-support'

// Ticket #410: the people of Northwind as the API answers them.
type Row = Record<string, unknown>

const WHOLE = { id: 'root', name: 'Northwind Logistics', isRoot: true }
export const NORTE = { id: 'norte', name: 'Sede Norte', isRoot: false }
export const ALMACEN = { id: 'almacen', name: 'Almacén Norte', isRoot: false }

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
  status: 'pending',
  invitation: { expiresAt: '2030-01-08T10:00:00.000Z', invitedBy: null },
})

// Someone's record: what `GET /people/:id` answers.
export const recordOf = (name: string, over: Row = {}): Row => ({
  userId: `u-${name}`,
  name,
  email: `${name.toLowerCase()}@example.com`,
  status: 'active',
  joinedAt: '2026-11-28T09:30:15.000Z',
  roles: [{ roleKey: 'admin', unit: NORTE }],
  invitedBy: null,
  ...over,
})

export const notMember = () => problem({ status: 404, code: 'companies.not_found' })
export const forbidden = () => problem({ status: 403, code: 'companies.forbidden' })

const COUNTS = { role: { owner: 1, admin: 2, member: 3, viewer: 0, none: 0 } }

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
}: {
  items?: Row[]
  counts?: { role: Record<string, number> }
  people?: Record<string, () => Response>
  role?: string | null
  manages?: string[]
  asked?: URLSearchParams[]
  list?: (query: URLSearchParams) => Response
  units?: () => Response | undefined
  views?: Parameters<typeof withViewsApi>[1]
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
    if (pathname === '/api/t/northwind/')
      return Response.json({ ...NORTHWIND, role, seesPeople: true })
    if (pathname === '/api/t/northwind/units') return units?.() ?? rest(request)
    if (pathname !== '/api/t/northwind/members') return rest(request)
    asked.push(searchParams)

    return list ? list(searchParams) : Response.json({ items, total: items.length, counts })
  }, views).answer
}
