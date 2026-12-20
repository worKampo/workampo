import { describe, expect, it } from 'vitest'
import { checkMove, isInside, pathIds, pathOf, type TreeUnit } from './unit-tree'

// A unit's path (the ids from the root down to it, each followed by '/'), what lies inside a unit, and where a
// unit may move.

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
  it('@id:companies-73-3 a new unit path is its parent path plus its id and a slash', () => {
    expect(pathOf('r/sn/', 'ae')).toBe('r/sn/ae/')
    expect(pathOf('r/', 'sn')).toBe('r/sn/')
  })

  it('@id:companies-73-10 a path gives its ids from the root down', () => {
    expect(pathIds('r/sn/an/')).toEqual(['r', 'sn', 'an'])
    expect(pathIds('r/')).toEqual(['r'])
  })

  it('@id:companies-73-9 what lies under a unit is inside it, at any depth', () => {
    expect(isInside(almacenNorte.path, sedeNorte.path)).toBe(true)
    expect(isInside(pasillo.path, sedeNorte.path)).toBe(true)
    expect(isInside(pasillo.path, root.path)).toBe(true)
  })

  it('@id:companies-73-9 a unit is not inside itself, its parent, a sibling or an id that is a prefix of its own', () => {
    expect(isInside(sedeNorte.path, sedeNorte.path)).toBe(false)
    expect(isInside(sedeNorte.path, almacenNorte.path)).toBe(false)
    expect(isInside(almacenNorte.path, sedeSur.path)).toBe(false)
    expect(isInside(sedeNorte.path, s.path)).toBe(false)
  })
})

describe('checkMove', () => {
  it('@id:companies-73-10 a unit moves to an active unit outside its branch', () => {
    expect(checkMove(almacenNorte, sedeSur)).toEqual({ ok: true })
    expect(checkMove(almacenNorte, root)).toEqual({ ok: true })
    expect(checkMove(sedeNorte, finanzas)).toEqual({ ok: true })
  })

  it('@id:companies-73-12 a unit cannot move into itself or anything it holds', () => {
    expect(checkMove(sedeNorte, sedeNorte)).toEqual({ ok: false, reason: 'cycle' })
    expect(checkMove(sedeNorte, almacenNorte)).toEqual({ ok: false, reason: 'cycle' })
    expect(checkMove(sedeNorte, pasillo)).toEqual({ ok: false, reason: 'cycle' })
  })

  it('@id:companies-73-12 a unit cannot move into an inactive one', () => {
    expect(checkMove(almacenNorte, archivo)).toEqual({ ok: false, reason: 'inactive_target' })
  })

  it('@id:companies-73-9 moving to the place it already is changes nothing and is refused', () => {
    expect(checkMove(almacenNorte, sedeNorte)).toEqual({ ok: false, reason: 'same_place' })
  })

  it('@id:companies-73-16 the root never moves', () => {
    expect(checkMove(root, sedeSur)).toEqual({ ok: false, reason: 'root' })
  })

  it('@id:companies-73-9 an id that is a prefix of the unit id is no cycle', () => {
    expect(checkMove(sedeNorte, s)).toEqual({ ok: true })
  })
})
