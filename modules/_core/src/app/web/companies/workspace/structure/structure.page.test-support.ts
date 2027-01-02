import { shellApi } from '../workspace.route.test-support'

// Ticket #73: the units the page lists, as the API answers them (the whole tree in tree order).
type Row = Record<string, unknown>

const row = (over: Row & { id: string; parentId: string | null; name: string }): Row => ({
  kind: over.parentId ? 'site' : 'company',
  code: null,
  isActive: true,
  isRoot: over.parentId === null,
  people: 2,
  admins: [],
  hasAdmin: false,
  manage: true,
  manageInside: true,
  ...over,
})

export const NORTHWIND_TREE = [
  row({ id: 'root', parentId: null, name: 'Northwind Logistics', manage: false }),
  row({ id: 'norte', parentId: 'root', name: 'Sede Norte' }),
  row({ id: 'almacen', parentId: 'norte', name: 'Almacén Norte', kind: 'area' }),
  row({ id: 'sur', parentId: 'root', name: 'Sede Sur' }),
]

export function structureApi({
  items = NORTHWIND_TREE,
  scope = { manageAnywhere: true, branch: null },
  asked = [],
  preview = () => Response.json({ loses: [], gains: [], previewMark: 'm1' }),
  listFails = () => false,
  deactivation = () => Response.json({ units: 2, people: 1, previewMark: 'm1' }),
  reactivation = () => Response.json({}),
  deactivated = () => Response.json({}),
  moved = () => Response.json({}),
  limit = () => Response.json({ used: 3, max: 200 }),
}: {
  items?: Row[]
  scope?: Row
  asked?: string[]
  // The answer to «who loses and gains access» of a move, and when the list's request fails (it gets the
  // number of the request).
  preview?: () => Response
  listFails?: (nth: number) => boolean
  // The answers to «what turns off if I deactivate it» and to reactivating.
  deactivation?: () => Response
  reactivation?: (id: string) => Response | Promise<Response>
  // The answer to the deactivation itself.
  deactivated?: (body: unknown) => Response | Promise<Response>
  // The answer to the move itself, which gets the body it was sent.
  moved?: (body: unknown) => Response | Promise<Response>
  // The places there are, of those the company may have.
  limit?: () => Response
} = {}) {
  const shell = shellApi({ asked })
  let lists = 0
  return (request: Request) => {
    const { pathname } = new URL(request.url)
    if (pathname.endsWith('/units/limit')) return limit()
    if (pathname.endsWith('/move-preview')) return preview()
    if (pathname.endsWith('/deactivate-preview')) return deactivation()
    if (request.method === 'POST' && pathname.endsWith('/move')) {
      asked.push(`POST ${pathname}`)
      return request.json().then(moved)
    }
    if (request.method === 'POST' && /\/(de|re)activate$/.test(pathname)) {
      asked.push(`POST ${pathname}`)
      return pathname.endsWith('/reactivate')
        ? reactivation(pathname.split('/').at(-2) ?? '')
        : request.json().then(deactivated)
    }
    if (pathname === '/api/t/northwind/units' && request.method === 'GET') {
      lists += 1
      if (listFails(lists))
        return Response.json({ error: { code: 'api.unknown' } }, { status: 403 })

      const units = items.filter((unit) => !unit.isRoot)
      return Response.json({
        items,
        total: units.length,
        counts: { active: units.length, noAdmin: units.length, off: 0, all: units.length },
        kinds: ['site', 'area', 'Zona'],
        scope,
      })
    }

    return shell(request)
  }
}

// The tree with Sede Norte deactivated, and so what it holds.
export const NORTE_OFF = NORTHWIND_TREE.map((unit) =>
  unit.id === 'norte' || unit.id === 'almacen' ? { ...unit, isActive: false } : unit,
)
