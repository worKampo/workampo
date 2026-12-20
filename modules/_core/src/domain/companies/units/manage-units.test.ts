import { describe, expect, it } from 'vitest'

// Ticket #73: the action `core.units.manage` until `can()` (#74), from the caller's assignments on active units
// (the caller passes only those). `canManage(path)`: rename or move that unit, true when an owner or admin
// assignment sits strictly above it, so nobody touches their own unit and nobody the root. `canManageInside(path)`:
// create inside it and see its accesses, true when the assignment sits on it or above. The module does not exist
// yet: it is loaded at run time, so the file compiles and only these `it.fails` tests fail until it does. The
// implementer turns the loader into a plain import and keeps the types.
type UnitAssignment = { roleKey: string; unitPath: string }
type ManageUnitsModule = {
  MANAGE_UNITS: string
  canManage: (assignments: readonly UnitAssignment[], unitPath: string) => boolean
  canManageInside: (assignments: readonly UnitAssignment[], unitPath: string) => boolean
}

async function load() {
  const path = './manage-units'
  const module: ManageUnitsModule = await import(/* @vite-ignore */ path)
  return module
}

const ROOT = 'r/'
const SEDE_NORTE = 'r/sn/'
const ALMACEN_NORTE = 'r/sn/an/'
const PASILLO = 'r/sn/an/p1/'
const SEDE_SUR = 'r/ss/'
const FINANZAS = 'r/fi/'
// A sibling whose id is a prefix of Sede Norte's.
const S = 'r/s/'

describe('core.units.manage', () => {
  it.fails('@id:companies-73-17 the action key carries the core module prefix', async () => {
    const { MANAGE_UNITS } = await load()

    expect(MANAGE_UNITS).toBe('core.units.manage')
  })

  for (const roleKey of ['owner', 'admin']) {
    it.fails(`@id:companies-73-3 an ${roleKey} of the whole company manages every unit and creates anywhere`, async () => {
      const { canManage, canManageInside } = await load()
      const mine = [{ roleKey, unitPath: ROOT }]

      for (const path of [SEDE_NORTE, ALMACEN_NORTE, PASILLO, SEDE_SUR, FINANZAS]) {
        expect(canManage(mine, path)).toBe(true)
        expect(canManageInside(mine, path)).toBe(true)
      }
      expect(canManageInside(mine, ROOT)).toBe(true)
    })

    it.fails(`@id:companies-73-16 not even an ${roleKey} of the whole company manages the root`, async () => {
      const { canManage } = await load()

      expect(canManage([{ roleKey, unitPath: ROOT }], ROOT)).toBe(false)
    })
  }

  for (const roleKey of ['member', 'viewer']) {
    it.fails(`@id:companies-73-17 a ${roleKey}, of the company or of a unit, manages nothing`, async () => {
      const { canManage, canManageInside } = await load()
      const mine = [
        { roleKey, unitPath: ROOT },
        { roleKey, unitPath: SEDE_NORTE },
      ]

      for (const path of [ROOT, SEDE_NORTE, ALMACEN_NORTE, SEDE_SUR]) {
        expect(canManage(mine, path)).toBe(false)
        expect(canManageInside(mine, path)).toBe(false)
      }
    })
  }

  it.fails('@id:companies-73-18 an admin of Sede Norte manages what is inside it, not Sede Norte itself', async () => {
    const { canManage, canManageInside } = await load()
    const mine = [{ roleKey: 'admin', unitPath: SEDE_NORTE }]

    expect(canManage(mine, SEDE_NORTE)).toBe(false)
    expect(canManageInside(mine, SEDE_NORTE)).toBe(true)
    expect(canManage(mine, ALMACEN_NORTE)).toBe(true)
    expect(canManageInside(mine, ALMACEN_NORTE)).toBe(true)
    expect(canManage(mine, PASILLO)).toBe(true)
  })

  it.fails('@id:companies-73-18 an admin of Sede Norte manages nothing outside it, the root included', async () => {
    const { canManage, canManageInside } = await load()
    const mine = [{ roleKey: 'admin', unitPath: SEDE_NORTE }]

    for (const path of [ROOT, SEDE_SUR, FINANZAS, S]) {
      expect(canManage(mine, path)).toBe(false)
      expect(canManageInside(mine, path)).toBe(false)
    }
  })

  it.fails('@id:companies-73-18 an owner of a unit is a branch administrator too', async () => {
    const { canManage, canManageInside } = await load()
    const mine = [{ roleKey: 'owner', unitPath: SEDE_NORTE }]

    expect(canManage(mine, SEDE_NORTE)).toBe(false)
    expect(canManage(mine, ALMACEN_NORTE)).toBe(true)
    expect(canManageInside(mine, SEDE_SUR)).toBe(false)
  })

  it.fails('@id:companies-73-18 a viewer of the company and admin of Sede Norte manages only inside Sede Norte', async () => {
    const { canManage, canManageInside } = await load()
    const mine = [
      { roleKey: 'viewer', unitPath: ROOT },
      { roleKey: 'admin', unitPath: SEDE_NORTE },
    ]

    expect(canManage(mine, ALMACEN_NORTE)).toBe(true)
    expect(canManage(mine, SEDE_NORTE)).toBe(false)
    expect(canManageInside(mine, SEDE_SUR)).toBe(false)
    expect(canManageInside(mine, ROOT)).toBe(false)
  })

  it.fails('@id:companies-73-17 no assignments and unknown role keys manage nothing', async () => {
    const { canManage, canManageInside } = await load()

    expect(canManage([], ALMACEN_NORTE)).toBe(false)
    expect(canManageInside([], ROOT)).toBe(false)
    expect(canManage([{ roleKey: 'superadmin', unitPath: ROOT }], ALMACEN_NORTE)).toBe(false)
    expect(canManageInside([{ roleKey: 'Owner', unitPath: ROOT }], ROOT)).toBe(false)
  })
})
