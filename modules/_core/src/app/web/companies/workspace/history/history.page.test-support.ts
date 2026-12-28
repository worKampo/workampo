import { vi } from 'vitest'
import { problem } from '../../../_shared/testing/_shared/render-app'
import { shellApi } from '../workspace.route.test-support'

// Ticket #462: the history as the API answers it, by cursor.
type Row = Record<string, unknown>

export const person = (name: string | null, state = 'member') => ({
  userId: `u-${name}`,
  name,
  state,
})

export const entry = (nth: number, over: Row = {}): Row => ({
  id: `e${nth}`,
  createdAt: new Date(Date.UTC(2026, 10, 28, 9, 30) - nth * 60_000).toISOString(),
  action: 'core.units.renamed',
  area: 'core.units',
  actor: { type: 'person', ...person('Luis') },
  target: { type: 'unit', id: `t${nth}`, name: `Unidad ${nth}` },
  changes: [],
  consequences: [],
  units: [{ id: `t${nth}`, name: `Unidad ${nth}`, isRoot: false }],
  ...over,
})

export const entries = (count: number, from = 0) =>
  Array.from({ length: count }, (_, index) => entry(from + index))

export const SUPPORT = entry(1, {
  action: 'core.support.entered',
  area: 'support',
  actor: { type: 'support' },
  target: { type: 'company', id: 'c1', name: 'Northwind Logistics' },
  units: [],
})

export const DELETED = entry(2, { actor: { type: 'person', ...person(null, 'deleted') } })

export const page = (items: Row[], nextCursor: string | null = null) =>
  Response.json({ items, nextCursor })

export const forbidden = () => problem({ status: 403, code: 'companies.forbidden' })

export const notMember = () => problem({ status: 404, code: 'companies.not_found' })

// An entry as its own route answers it: with the path of each unit and the others of its request.
export const recordOf = (row: Row, over: Row = {}): Row => ({
  ...row,
  paths: (row.units as Row[]).map((unit) => [unit]),
  sameRequest: [],
  ...over,
})

// The history with its records and its people: what is not in `records` or `people` is a 404.
export function recordsApi({
  items,
  records = {},
  people = {},
  asked = [],
}: {
  items: Row[]
  records?: Record<string, Row | (() => Response | Promise<Response>)>
  people?: Record<string, Row | (() => Response)>
  asked?: string[]
}) {
  const list = historyApi(() => page(items))
  const byId = Object.fromEntries(items.map((item) => [item.id as string, recordOf(item)]))
  const answer = (found: Row | (() => Response | Promise<Response>) | undefined) => {
    if (typeof found === 'function') return found()

    return found ? Response.json(found) : notMember()
  }

  return (request: Request) => {
    const { pathname } = new URL(request.url)
    const [, kind, id] = /^\/api\/t\/northwind\/(history|people)\/(.+)$/.exec(pathname) ?? []
    if (!kind || !id) return list(request)
    asked.push(pathname)

    return answer(kind === 'people' ? people[id] : (records[id] ?? byId[id]))
  }
}

// `answer` gets the query of each request of the history; `asked` keeps them in order.
export function historyApi(
  answer: (query: URLSearchParams, nth: number) => Response | Promise<Response>,
  asked: URLSearchParams[] = [],
) {
  const shell = shellApi()
  return (request: Request) => {
    const { pathname, searchParams } = new URL(request.url)
    // Who the filters offer, which the page asks for on its own.
    if (pathname === '/api/t/northwind/history-participants') return Response.json({ items: [] })
    if (pathname !== '/api/t/northwind/history') return shell(request)
    asked.push(searchParams)

    return answer(searchParams, asked.length)
  }
}

// A phone: every `min-width` query of the page is false.
export const stubPhone = () =>
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
