import { shellApi } from '../workspace.route.test-support'

// Ticket #73: the units the page lists, as the API answers them (the whole tree in tree order).
type Row = Record<string, unknown>

const row = (over: Row & { id: string; parentId: string | null; name: string }): Row => ({
  kind: over.parentId ? 'Sede' : '',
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
  row({ id: 'almacen', parentId: 'norte', name: 'Almacén Norte', kind: 'Área' }),
  row({ id: 'sur', parentId: 'root', name: 'Sede Sur' }),
]

export function structureApi({
  items = NORTHWIND_TREE,
  scope = { manageAnywhere: true, branch: null },
  asked = [],
}: {
  items?: Row[]
  scope?: Row
  asked?: string[]
} = {}) {
  const shell = shellApi({ asked })
  return (request: Request) => {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/t/northwind/units' && request.method === 'GET') {
      const units = items.filter((unit) => !unit.isRoot)
      return Response.json({
        items,
        total: units.length,
        counts: { active: units.length, noAdmin: units.length, off: 0, all: units.length },
        kinds: ['Sede', 'Área'],
        scope,
      })
    }

    return shell(request)
  }
}
