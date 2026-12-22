import { describe, expect, it } from 'vitest'
import { deactivationEffect } from './unit-access'

// Ticket #73, E13: what deactivating a unit turns off and who loses the access. `units`: every unit of the company;
// `assignments`: those on active units, as the caller reads them. The result gives the unit and the active
// units inside it, and the people whose every access lies inside the branch; the dialog counts them.
type Assignment = { memberId: string; roleKey: string; unitPath: string }
type Unit = { id: string; path: string; isActive: boolean }

const ROOT = 'r/'
const SEDE_NORTE = 'r/sn/'
const ALMACEN_NORTE = 'r/sn/an/'
const OFICINA_NORTE = 'r/sn/on/'
const SEDE_SUR = 'r/ss/'
const ALMACEN_SUR = 'r/ss/as/'
const FINANZAS = 'r/fi/'

// Each unit's id is its own segment of the path.
const u = (path: string, isActive = true): Unit => ({
  id: path.split('/').at(-2) ?? path,
  path,
  isActive,
})
const a = (memberId: string, [roleKey, unitPath]: [string, string]): Assignment => ({
  memberId,
  roleKey,
  unitPath,
})

const TREE = [
  u(ROOT),
  u(SEDE_NORTE),
  u(ALMACEN_NORTE),
  u(OFICINA_NORTE),
  u(SEDE_SUR),
  u(ALMACEN_SUR),
  u(FINANZAS),
]

// Ana owns the company and Iván is a member of all of it; Bea administers Sede Norte; Eva sees Sede Norte and
// works in Sede Sur; Dani works in Almacén Norte (twice); Fran in Oficina Norte; Carla in Sede Sur; Hugo in
// Finanzas.
const NORTHWIND = [
  a('ana', ['owner', ROOT]),
  a('ivan', ['member', ROOT]),
  a('bea', ['admin', SEDE_NORTE]),
  a('eva', ['viewer', SEDE_NORTE]),
  a('eva', ['member', SEDE_SUR]),
  a('dani', ['member', ALMACEN_NORTE]),
  a('dani', ['viewer', ALMACEN_NORTE]),
  a('fran', ['member', OFICINA_NORTE]),
  a('carla', ['member', SEDE_SUR]),
  a('hugo', ['member', FINANZAS]),
]

// The dialog says how many of each.
const deactivationCounts = (...args: Parameters<typeof deactivationEffect>) => {
  const { unitIds, memberIds } = deactivationEffect(...args)

  return { units: unitIds.length, people: memberIds.length }
}

describe('deactivationEffect', () => {
  it('@id:companies-73-13 counts the unit and the units inside it, and who has no access left outside the branch', () => {
    // Bea, Dani and Fran have nothing but Sede Norte's branch; Eva keeps Sede Sur, the whole company ones the root.
    expect(deactivationCounts(SEDE_NORTE, TREE, NORTHWIND)).toEqual({ units: 3, people: 3 })
  })

  it('@id:companies-73-13 one person with an access only in Almacén Norte: the example of the dialog', () => {
    expect(
      deactivationCounts(SEDE_NORTE, TREE, [
        a('ana', ['owner', ROOT]),
        a('ivan', ['member', ALMACEN_NORTE]),
      ]),
    ).toEqual({ units: 3, people: 1 })
  })

  it('@id:companies-73-13 a unit with nothing inside counts itself, each person once however many roles they hold', () => {
    expect(deactivationCounts(ALMACEN_NORTE, TREE, NORTHWIND)).toEqual({ units: 1, people: 1 })
    expect(deactivationCounts(FINANZAS, TREE, NORTHWIND)).toEqual({ units: 1, people: 1 })
  })

  it('@id:companies-73-13 who has another access outside the branch, even below the root, loses nothing', () => {
    expect(deactivationCounts(SEDE_SUR, TREE, NORTHWIND)).toEqual({ units: 2, people: 1 })
  })

  it('@id:companies-73-13 a unit already off inside the branch is not counted, and its people are not given', () => {
    const tree = TREE.map((unit) => (unit.path === OFICINA_NORTE ? u(OFICINA_NORTE, false) : unit))
    const active = NORTHWIND.filter((assignment) => assignment.unitPath !== OFICINA_NORTE)

    expect(deactivationCounts(SEDE_NORTE, tree, active)).toEqual({ units: 2, people: 2 })
  })

  it('@id:companies-73-13 a unit nobody has access to takes nobody, and a path that only starts the same is not inside', () => {
    const tree = [...TREE, u('r/sn2/'), u('r/sn2/x/')]

    expect(deactivationCounts(OFICINA_NORTE, tree, [a('ana', ['owner', ROOT])])).toEqual({
      units: 1,
      people: 0,
    })
    expect(deactivationCounts(SEDE_NORTE, tree, [a('zoe', ['member', 'r/sn2/x/'])])).toEqual({
      units: 3,
      people: 0,
    })
  })

  it('@id:companies-586-2 gives which units turn off and who loses the access, each once', () => {
    expect(deactivationEffect(SEDE_NORTE, TREE, NORTHWIND)).toEqual({
      unitIds: ['sn', 'an', 'on'],
      memberIds: ['bea', 'dani', 'fran'],
    })
  })

  it('@id:companies-586-2 gives the same units when only the branch moved since', () => {
    const moved = (path: string) => ({ ...u(path), path: path.replace(ROOT, 'r/ss/') })
    const tree = [u(ROOT), u(SEDE_SUR), ...[SEDE_NORTE, ALMACEN_NORTE, OFICINA_NORTE].map(moved)]

    expect(deactivationEffect('r/ss/sn/', tree, []).unitIds).toEqual(['sn', 'an', 'on'])
  })
})
