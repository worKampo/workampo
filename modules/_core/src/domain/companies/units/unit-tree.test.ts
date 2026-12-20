import { describe, expect, it } from 'vitest'

// Ticket #73: a unit's path (the ids from the root down to it, each followed by '/'), what lies inside a unit,
// and where a unit may move. The module does not exist yet: it is loaded at run time, so the file compiles and
// only these `it.fails` tests fail until it does. The implementer turns the loader into a plain import and keeps
// the types.
type TreeUnit = { id: string; parentId: string | null; path: string; isActive: boolean }
type MoveCheck =
  | { ok: true }
  | { ok: false; reason: 'root' | 'cycle' | 'inactive_target' | 'same_place' }
type UnitTreeModule = {
  pathOf: (parentPath: string, id: string) => string
  // Strictly inside: a unit is not inside itself.
  isInside: (path: string, ancestorPath: string) => boolean
  // The ids of a path, from the root down to the unit.
  pathIds: (path: string) => string[]
  checkMove: (unit: TreeUnit, target: TreeUnit) => MoveCheck
}

async function load() {
  const path = './unit-tree'
  const module: UnitTreeModule = await import(/* @vite-ignore */ path)
  return module
}

const unit = (
  id: string,
  { parent, isActive = true }: { parent: TreeUnit | null; isActive?: boolean },
): TreeUnit => ({
  id,
  parentId: parent?.id ?? null,
  path: `${parent?.path ?? ''}${id}/`,
  isActive,
})

// Northwind Logistics: Sede Norte (Almacén Norte, with a Pasillo inside), Sede Sur, Finanzas, and an
// inactive Archivo. `s` is a sibling whose id is a prefix of Sede Norte's.
const root = unit('r', { parent: null })
const sedeNorte = unit('sn', { parent: root })
const almacenNorte = unit('an', { parent: sedeNorte })
const pasillo = unit('p1', { parent: almacenNorte })
const sedeSur = unit('ss', { parent: root })
const finanzas = unit('fi', { parent: root })
const archivo = unit('ar', { parent: root, isActive: false })
const s = unit('s', { parent: root })

describe('paths', () => {
  it.fails('@id:companies-73-3 a new unit path is its parent path plus its id and a slash', async () => {
    const { pathOf } = await load()

    expect(pathOf('r/sn/', 'ae')).toBe('r/sn/ae/')
    expect(pathOf('r/', 'sn')).toBe('r/sn/')
  })

  it.fails('@id:companies-73-10 a path gives its ids from the root down', async () => {
    const { pathIds } = await load()

    expect(pathIds('r/sn/an/')).toEqual(['r', 'sn', 'an'])
    expect(pathIds('r/')).toEqual(['r'])
  })

  it.fails('@id:companies-73-9 what lies under a unit is inside it, at any depth', async () => {
    const { isInside } = await load()

    expect(isInside(almacenNorte.path, sedeNorte.path)).toBe(true)
    expect(isInside(pasillo.path, sedeNorte.path)).toBe(true)
    expect(isInside(pasillo.path, root.path)).toBe(true)
  })

  it.fails('@id:companies-73-9 a unit is not inside itself, its parent, a sibling or an id that is a prefix of its own', async () => {
    const { isInside } = await load()

    expect(isInside(sedeNorte.path, sedeNorte.path)).toBe(false)
    expect(isInside(sedeNorte.path, almacenNorte.path)).toBe(false)
    expect(isInside(almacenNorte.path, sedeSur.path)).toBe(false)
    expect(isInside(sedeNorte.path, s.path)).toBe(false)
  })
})

describe('checkMove', () => {
  it.fails('@id:companies-73-10 a unit moves to an active unit outside its branch', async () => {
    const { checkMove } = await load()

    expect(checkMove(almacenNorte, sedeSur)).toEqual({ ok: true })
    expect(checkMove(almacenNorte, root)).toEqual({ ok: true })
    expect(checkMove(sedeNorte, finanzas)).toEqual({ ok: true })
  })

  it.fails('@id:companies-73-12 a unit cannot move into itself or anything it holds', async () => {
    const { checkMove } = await load()

    expect(checkMove(sedeNorte, sedeNorte)).toEqual({ ok: false, reason: 'cycle' })
    expect(checkMove(sedeNorte, almacenNorte)).toEqual({ ok: false, reason: 'cycle' })
    expect(checkMove(sedeNorte, pasillo)).toEqual({ ok: false, reason: 'cycle' })
  })

  it.fails('@id:companies-73-12 a unit cannot move into an inactive one', async () => {
    const { checkMove } = await load()

    expect(checkMove(almacenNorte, archivo)).toEqual({ ok: false, reason: 'inactive_target' })
  })

  it.fails('@id:companies-73-9 moving to the place it already is changes nothing and is refused', async () => {
    const { checkMove } = await load()

    expect(checkMove(almacenNorte, sedeNorte)).toEqual({ ok: false, reason: 'same_place' })
  })

  it.fails('@id:companies-73-16 the root never moves', async () => {
    const { checkMove } = await load()

    expect(checkMove(root, sedeSur)).toEqual({ ok: false, reason: 'root' })
  })

  it.fails('@id:companies-73-9 an id that is a prefix of the unit id is no cycle', async () => {
    const { checkMove } = await load()

    expect(checkMove(sedeNorte, s)).toEqual({ ok: true })
  })
})
