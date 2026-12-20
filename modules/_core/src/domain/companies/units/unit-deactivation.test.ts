import { describe, expect, it } from 'vitest'

// Ticket #73, E13: what deactivating a unit turns off and who loses the access. The function does not exist yet:
// it is loaded at run time, so the file compiles and only these `it.fails` tests fail until it does. The
// implementer turns the loader into a plain import and keeps the types. It lives in `unit-access.ts`, beside the
// other counts of a branch.
type Assignment = { memberId: string; roleKey: string; unitPath: string }
type Unit = { path: string; isActive: boolean }
type DeactivationModule = {
  // `units`: every unit of the company; `assignments`: those on active units, as the caller reads them. `units`
  // is the unit and the active units inside it, which are the ones that turn off; `people`, those whose every
  // access lies inside the branch, so who lose all they had there and nothing is left elsewhere.
  deactivationCounts: (
    unitPath: string,
    units: readonly Unit[],
    assignments: readonly Assignment[],
  ) => { units: number; people: number }
}

async function load() {
  const path = './unit-access'
  const module: DeactivationModule = await import(/* @vite-ignore */ path)
  return module
}

const ROOT = 'r/'
const SEDE_NORTE = 'r/sn/'
const ALMACEN_NORTE = 'r/sn/an/'
const OFICINA_NORTE = 'r/sn/on/'
const SEDE_SUR = 'r/ss/'
const ALMACEN_SUR = 'r/ss/as/'
const FINANZAS = 'r/fi/'

const u = (path: string, isActive = true): Unit => ({ path, isActive })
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

describe('deactivationCounts', () => {
  it.fails('@id:companies-73-13 counts the unit and the units inside it, and who has no access left outside the branch', async () => {
    const { deactivationCounts } = await load()

    // Bea, Dani and Fran have nothing but Sede Norte's branch; Eva keeps Sede Sur, the whole company ones the root.
    expect(deactivationCounts(SEDE_NORTE, TREE, NORTHWIND)).toEqual({ units: 3, people: 3 })
  })

  it.fails('@id:companies-73-13 one person with an access only in Almacén Norte: the example of the dialog', async () => {
    const { deactivationCounts } = await load()

    expect(
      deactivationCounts(SEDE_NORTE, TREE, [
        a('ana', ['owner', ROOT]),
        a('ivan', ['member', ALMACEN_NORTE]),
      ]),
    ).toEqual({ units: 3, people: 1 })
  })

  it.fails('@id:companies-73-13 a unit with nothing inside counts itself, each person once however many roles they hold', async () => {
    const { deactivationCounts } = await load()

    expect(deactivationCounts(ALMACEN_NORTE, TREE, NORTHWIND)).toEqual({ units: 1, people: 1 })
    expect(deactivationCounts(FINANZAS, TREE, NORTHWIND)).toEqual({ units: 1, people: 1 })
  })

  it.fails('@id:companies-73-13 who has another access outside the branch, even below the root, loses nothing', async () => {
    const { deactivationCounts } = await load()

    expect(deactivationCounts(SEDE_SUR, TREE, NORTHWIND)).toEqual({ units: 2, people: 1 })
  })

  it.fails('@id:companies-73-13 a unit already off inside the branch is not counted, and its people are not given', async () => {
    const { deactivationCounts } = await load()
    const tree = TREE.map((unit) => (unit.path === OFICINA_NORTE ? u(OFICINA_NORTE, false) : unit))
    const active = NORTHWIND.filter((assignment) => assignment.unitPath !== OFICINA_NORTE)

    expect(deactivationCounts(SEDE_NORTE, tree, active)).toEqual({ units: 2, people: 2 })
  })

  it.fails('@id:companies-73-13 a unit nobody has access to takes nobody, and a path that only starts the same is not inside', async () => {
    const { deactivationCounts } = await load()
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
})
