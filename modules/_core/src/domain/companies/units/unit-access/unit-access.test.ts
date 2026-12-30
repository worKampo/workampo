import { describe, expect, it } from 'vitest'
import { accessOf, adminsOf, type MemberAccess, moveDiff, peopleCount } from './unit-access'

// Who reaches a unit, from the accesses of the company (on active units, as the caller passes them). An
// access on a unit reaches it and everything inside it. Lists come back without repeats, in any
// order.

const ROOT = 'r/'
const SEDE_NORTE = 'r/sn/'
const ALMACEN_NORTE = 'r/sn/an/'
const OFICINA_NORTE = 'r/sn/on/'
const SEDE_SUR = 'r/ss/'
const FINANZAS = 'r/fi/'

const a = (memberId: string, [roleKey, unitPath]: [string, string]): MemberAccess => ({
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
  it('@id:companies-73-22 here are those with an access on the unit itself, once each', () => {
    expect(sorted(accessOf(SEDE_NORTE, NORTHWIND).here)).toEqual(['bea', 'eva'])
    expect(accessOf(ALMACEN_NORTE, NORTHWIND).here).toEqual(['dani'])
  })

  it('@id:companies-73-22 above are those with an access on a unit above, with the unit they come through', () => {
    expect(byMember(accessOf(ALMACEN_NORTE, NORTHWIND).above)).toEqual([
      { memberId: 'ana', viaPath: ROOT },
      { memberId: 'bea', viaPath: SEDE_NORTE },
      { memberId: 'eva', viaPath: SEDE_NORTE },
      { memberId: 'ivan', viaPath: ROOT },
      { memberId: 'rosa', viaPath: ROOT },
    ])
  })

  it('@id:companies-73-22 neither list holds those with an access below the unit or beside it', () => {
    const { here, above } = accessOf(SEDE_NORTE, NORTHWIND)
    const everyone = [...here, ...above.map((row) => row.memberId)]

    for (const outside of ['dani', 'fran', 'carla', 'hugo']) expect(everyone).not.toContain(outside)
  })

  it('@id:companies-73-22 a unit nobody has an access on has nobody here', () => {
    expect(accessOf('r/sn/an/p1/', NORTHWIND).here).toEqual([])
    expect(accessOf(SEDE_NORTE, []).above).toEqual([])
  })
})

describe('adminsOf', () => {
  it('@id:companies-73-1 the administrators of a unit are those on it or above it, without the whole company ones', () => {
    expect(adminsOf(SEDE_NORTE, NORTHWIND)).toEqual(['bea'])
    expect(adminsOf(ALMACEN_NORTE, NORTHWIND)).toEqual(['bea'])
  })

  it('@id:companies-73-21 a unit with only the whole company administrators above has none', () => {
    expect(adminsOf(SEDE_SUR, NORTHWIND)).toEqual([])
    expect(adminsOf(FINANZAS, NORTHWIND)).toEqual([])
  })

  it('@id:companies-73-21 members and viewers are no administrators, wherever they are', () => {
    expect(
      adminsOf(OFICINA_NORTE, [
        a('fran', ['member', OFICINA_NORTE]),
        a('eva', ['viewer', SEDE_NORTE]),
      ]),
    ).toEqual([])
  })

  it('@id:companies-73-1 an owner of a unit counts as its administrator', () => {
    expect(adminsOf(SEDE_SUR, [a('olga', ['owner', SEDE_SUR])])).toEqual(['olga'])
  })
})

describe('peopleCount', () => {
  it('@id:companies-73-1 counts the people with an access on the unit itself, each once', () => {
    expect(peopleCount(SEDE_NORTE, NORTHWIND)).toBe(2)
    expect(peopleCount(ALMACEN_NORTE, NORTHWIND)).toBe(1)
    expect(peopleCount(SEDE_SUR, NORTHWIND)).toBe(2)
    expect(peopleCount(ROOT, NORTHWIND)).toBe(3)
    expect(peopleCount('r/sn/an/p1/', NORTHWIND)).toBe(0)
  })
})

describe('moveDiff', () => {
  it('@id:companies-73-9 moving Almacén Norte to Sede Sur: who only had it through Sede Norte loses it, who is in Sede Sur gains it', () => {
    const { loses, gains } = moveDiff(
      { unitPath: ALMACEN_NORTE, newParentPath: SEDE_SUR },
      NORTHWIND,
    )

    expect(sorted(loses)).toEqual(['bea'])
    expect(sorted(gains)).toEqual(['carla'])
  })

  it('@id:companies-73-9 the whole company ones, those on the unit and those on both places neither lose nor gain', () => {
    const { loses, gains } = moveDiff(
      { unitPath: ALMACEN_NORTE, newParentPath: SEDE_SUR },
      NORTHWIND,
    )

    for (const kept of ['ana', 'rosa', 'ivan', 'dani', 'eva', 'fran', 'hugo']) {
      expect(loses).not.toContain(kept)
      expect(gains).not.toContain(kept)
    }
  })

  it('@id:companies-73-9 moving under a sibling keeps the common parent: only the sibling people gain', () => {
    const { loses, gains } = moveDiff(
      { unitPath: ALMACEN_NORTE, newParentPath: OFICINA_NORTE },
      NORTHWIND,
    )

    expect(loses).toEqual([])
    expect(sorted(gains)).toEqual(['fran'])
  })

  it('@id:companies-73-9 moving up to the company: those of the old place lose it, nobody gains', () => {
    const { loses, gains } = moveDiff({ unitPath: ALMACEN_NORTE, newParentPath: ROOT }, NORTHWIND)

    expect(sorted(loses)).toEqual(['bea', 'eva'])
    expect(gains).toEqual([])
  })

  it('@id:companies-73-9 a unit right under the company loses nobody when it moves', () => {
    const { loses, gains } = moveDiff({ unitPath: SEDE_SUR, newParentPath: FINANZAS }, NORTHWIND)

    expect(loses).toEqual([])
    expect(sorted(gains)).toEqual(['hugo'])
  })
})
