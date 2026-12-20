import { describe, expect, it } from 'vitest'

// Ticket #73: who reaches a unit, from the assignments of the company (on active units, as the caller passes
// them). An assignment on a unit is an access to it and to everything inside it. The module does not exist yet:
// it is loaded at run time, so the file compiles and only these `it.fails` tests fail until it does. The
// implementer turns the loader into a plain import and keeps the types. Lists come back without repeats, in any
// order.
type Assignment = { memberId: string; roleKey: string; unitPath: string }
type UnitAccessModule = {
  // `here`: assigned on the unit itself; `above`: assigned on a unit above it, the root included, and through which.
  accessOf: (
    unitPath: string,
    assignments: readonly Assignment[],
  ) => { here: string[]; above: { memberId: string; viaPath: string }[] }
  // Owners and admins on the unit or above it, those of the whole company (the root) left out.
  adminsOf: (unitPath: string, assignments: readonly Assignment[]) => string[]
  // People with an access on the unit itself.
  peopleCount: (unitPath: string, assignments: readonly Assignment[]) => number
  // Who stops reaching the unit, and who starts, when it moves under `newParentPath`.
  moveDiff: (
    move: { unitPath: string; newParentPath: string },
    assignments: readonly Assignment[],
  ) => { loses: string[]; gains: string[] }
}

async function load() {
  const path = './unit-access'
  const module: UnitAccessModule = await import(/* @vite-ignore */ path)
  return module
}

const ROOT = 'r/'
const SEDE_NORTE = 'r/sn/'
const ALMACEN_NORTE = 'r/sn/an/'
const OFICINA_NORTE = 'r/sn/on/'
const SEDE_SUR = 'r/ss/'
const FINANZAS = 'r/fi/'

const a = (memberId: string, [roleKey, unitPath]: [string, string]): Assignment => ({
  memberId,
  roleKey,
  unitPath,
})

// Ana owns the company, Rosa administers it and Iván is a member of all of it; Bea administers Sede Norte, Eva
// sees Sede Norte and works in Sede Sur, Dani works in Almacén Norte (twice), Fran in Oficina Norte, Carla in Sede
// Sur and Hugo in Finanzas.
const NORTHWIND = [
  a('ana', ['owner', ROOT]),
  a('rosa', ['admin', ROOT]),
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

const sorted = (ids: readonly string[]) => [...ids].sort()
const byMember = (rows: readonly { memberId: string; viaPath: string }[]) =>
  [...rows].sort((x, y) => x.memberId.localeCompare(y.memberId))

describe('accessOf', () => {
  it.fails('@id:companies-73-22 here are those assigned on the unit itself, once each', async () => {
    const { accessOf } = await load()

    expect(sorted(accessOf(SEDE_NORTE, NORTHWIND).here)).toEqual(['bea', 'eva'])
    expect(accessOf(ALMACEN_NORTE, NORTHWIND).here).toEqual(['dani'])
  })

  it.fails('@id:companies-73-22 above are those assigned on a unit above, with the unit they come through', async () => {
    const { accessOf } = await load()

    expect(byMember(accessOf(ALMACEN_NORTE, NORTHWIND).above)).toEqual([
      { memberId: 'ana', viaPath: ROOT },
      { memberId: 'bea', viaPath: SEDE_NORTE },
      { memberId: 'eva', viaPath: SEDE_NORTE },
      { memberId: 'ivan', viaPath: ROOT },
      { memberId: 'rosa', viaPath: ROOT },
    ])
  })

  it.fails('@id:companies-73-22 neither list holds those assigned below the unit or beside it', async () => {
    const { accessOf } = await load()
    const { here, above } = accessOf(SEDE_NORTE, NORTHWIND)
    const everyone = [...here, ...above.map((row) => row.memberId)]

    for (const outside of ['dani', 'fran', 'carla', 'hugo']) expect(everyone).not.toContain(outside)
  })

  it.fails('@id:companies-73-22 a unit nobody is assigned on has nobody here', async () => {
    const { accessOf } = await load()

    expect(accessOf('r/sn/an/p1/', NORTHWIND).here).toEqual([])
    expect(accessOf(SEDE_NORTE, []).above).toEqual([])
  })
})

describe('adminsOf', () => {
  it.fails('@id:companies-73-1 the administrators of a unit are those on it or above it, without the whole company ones', async () => {
    const { adminsOf } = await load()

    expect(adminsOf(SEDE_NORTE, NORTHWIND)).toEqual(['bea'])
    expect(adminsOf(ALMACEN_NORTE, NORTHWIND)).toEqual(['bea'])
  })

  it.fails('@id:companies-73-21 a unit with only the whole company administrators above has none', async () => {
    const { adminsOf } = await load()

    expect(adminsOf(SEDE_SUR, NORTHWIND)).toEqual([])
    expect(adminsOf(FINANZAS, NORTHWIND)).toEqual([])
  })

  it.fails('@id:companies-73-21 members and viewers are no administrators, wherever they are', async () => {
    const { adminsOf } = await load()

    expect(
      adminsOf(OFICINA_NORTE, [
        a('fran', ['member', OFICINA_NORTE]),
        a('eva', ['viewer', SEDE_NORTE]),
      ]),
    ).toEqual([])
  })

  it.fails('@id:companies-73-1 an owner of a unit counts as its administrator', async () => {
    const { adminsOf } = await load()

    expect(adminsOf(SEDE_SUR, [a('olga', ['owner', SEDE_SUR])])).toEqual(['olga'])
  })
})

describe('peopleCount', () => {
  it.fails('@id:companies-73-1 counts the people with an access on the unit itself, each once', async () => {
    const { peopleCount } = await load()

    expect(peopleCount(SEDE_NORTE, NORTHWIND)).toBe(2)
    expect(peopleCount(ALMACEN_NORTE, NORTHWIND)).toBe(1)
    expect(peopleCount(SEDE_SUR, NORTHWIND)).toBe(2)
    expect(peopleCount(ROOT, NORTHWIND)).toBe(3)
    expect(peopleCount('r/sn/an/p1/', NORTHWIND)).toBe(0)
  })
})

describe('moveDiff', () => {
  it.fails('@id:companies-73-9 moving Almacén Norte to Sede Sur: who only had it through Sede Norte loses it, who is in Sede Sur gains it', async () => {
    const { moveDiff } = await load()

    const { loses, gains } = moveDiff(
      { unitPath: ALMACEN_NORTE, newParentPath: SEDE_SUR },
      NORTHWIND,
    )

    expect(sorted(loses)).toEqual(['bea'])
    expect(sorted(gains)).toEqual(['carla'])
  })

  it.fails('@id:companies-73-9 the whole company ones, those on the unit and those on both places neither lose nor gain', async () => {
    const { moveDiff } = await load()

    const { loses, gains } = moveDiff(
      { unitPath: ALMACEN_NORTE, newParentPath: SEDE_SUR },
      NORTHWIND,
    )

    for (const kept of ['ana', 'rosa', 'ivan', 'dani', 'eva', 'fran', 'hugo']) {
      expect(loses).not.toContain(kept)
      expect(gains).not.toContain(kept)
    }
  })

  it.fails('@id:companies-73-9 moving under a sibling keeps the common parent: only the sibling people gain', async () => {
    const { moveDiff } = await load()

    const { loses, gains } = moveDiff(
      { unitPath: ALMACEN_NORTE, newParentPath: OFICINA_NORTE },
      NORTHWIND,
    )

    expect(loses).toEqual([])
    expect(sorted(gains)).toEqual(['fran'])
  })

  it.fails('@id:companies-73-9 moving up to the company: those of the old place lose it, nobody gains', async () => {
    const { moveDiff } = await load()

    const { loses, gains } = moveDiff({ unitPath: ALMACEN_NORTE, newParentPath: ROOT }, NORTHWIND)

    expect(sorted(loses)).toEqual(['bea', 'eva'])
    expect(gains).toEqual([])
  })

  it.fails('@id:companies-73-9 a unit right under the company loses nobody when it moves', async () => {
    const { moveDiff } = await load()

    const { loses, gains } = moveDiff({ unitPath: SEDE_SUR, newParentPath: FINANZAS }, NORTHWIND)

    expect(loses).toEqual([])
    expect(sorted(gains)).toEqual(['hugo'])
  })
})
