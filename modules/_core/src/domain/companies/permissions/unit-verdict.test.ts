import { describe, expect, it } from 'vitest'
import {
  ACTIONS,
  ALMACEN_NORTE,
  ALMACEN_SUR,
  accessOf,
  FINANZAS,
  OFICINA_NORTE,
  off,
  on,
  ROOT,
  SEDE_NORTE,
  SEDE_SUR,
} from './permissions.test-support'
import { type UnitRequest, unitVerdict } from './unit-verdict'

// Ticket #592: unitVerdict(access, { action, unitPath, on, seenBy }), what a units route answers the caller
// (decision 3 of #74). `on: 'unit'` asks the action on the unit itself, as can(); `on: 'inside'` on something
// inside it, as canInside(). What every member sees (the unit, in the tree) is refused with 403; people and
// accesses are refused with 404 outside the branches where the caller holds the action, and with 403 when the
// caller holds it nowhere.

const EVERY_UNIT = [ROOT, SEDE_NORTE, ALMACEN_NORTE, OFICINA_NORTE, SEDE_SUR, ALMACEN_SUR, FINANZAS]

const manage = (unitPath: string, where: UnitRequest['on'] = 'unit'): UnitRequest => ({
  action: ACTIONS.unitsManage,
  unitPath,
  on: where,
  seenBy: 'every-member',
})

const seePeople = (unitPath: string): UnitRequest => ({
  action: ACTIONS.membersView,
  unitPath,
  on: 'unit',
  seenBy: 'holders',
})

const adminOfSedeNorte = accessOf([on('admin', SEDE_NORTE)])

describe('unitVerdict', () => {
  describe("on: 'unit' follows can(), on: 'inside' follows canInside()", () => {
    it.fails('@id:companies-74-3 an admin of Sede Norte cannot manage Sede Norte itself', () => {
      expect(unitVerdict(adminOfSedeNorte, manage(SEDE_NORTE))).toBe('forbidden')
    })

    it.fails('@id:companies-74-3 an admin of Sede Norte may manage inside Sede Norte', () => {
      expect(unitVerdict(adminOfSedeNorte, manage(SEDE_NORTE, 'inside'))).toBe('allowed')
    })

    it.fails('@id:companies-74-3 an admin of Sede Norte may manage Almacén Norte', () => {
      expect(unitVerdict(adminOfSedeNorte, manage(ALMACEN_NORTE))).toBe('allowed')
      expect(unitVerdict(adminOfSedeNorte, manage(OFICINA_NORTE))).toBe('allowed')
    })

    it.fails('an admin of Sede Norte may not manage inside Sede Sur nor inside the root', () => {
      expect(unitVerdict(adminOfSedeNorte, manage(SEDE_SUR, 'inside'))).toBe('forbidden')
      expect(unitVerdict(adminOfSedeNorte, manage(ROOT, 'inside'))).toBe('forbidden')
    })
  })

  describe("seenBy: 'every-member' (the unit, in the tree)", () => {
    it.fails('@id:companies-74-8 changing Sede Sur, which an admin of Sede Norte sees in the tree, is a 403', () => {
      expect(unitVerdict(adminOfSedeNorte, manage(SEDE_SUR))).toBe('forbidden')
    })

    it.fails('a refusal is always forbidden, never not_found, also outside the branch', () => {
      for (const unitPath of [SEDE_SUR, ALMACEN_SUR, FINANZAS, ROOT, SEDE_NORTE]) {
        expect(unitVerdict(adminOfSedeNorte, manage(unitPath))).toBe('forbidden')
        expect(unitVerdict(adminOfSedeNorte, { ...manage(unitPath), on: 'inside' })).not.toBe(
          'not_found',
        )
      }
    })

    it.fails('@id:companies-74-2 a viewer of the root is refused with 403 to manage any unit', () => {
      const viewer = accessOf([on('viewer', ROOT)])
      for (const unitPath of EVERY_UNIT) {
        expect(unitVerdict(viewer, manage(unitPath))).toBe('forbidden')
        expect(unitVerdict(viewer, manage(unitPath, 'inside'))).toBe('forbidden')
      }
    })
  })

  describe("seenBy: 'holders' (people and accesses)", () => {
    it.fails('@id:companies-74-8 an admin of Sede Norte gets not_found for the accesses of Sede Sur, Finanzas and the root', () => {
      for (const unitPath of [SEDE_SUR, ALMACEN_SUR, FINANZAS, ROOT])
        expect(unitVerdict(adminOfSedeNorte, seePeople(unitPath))).toBe('not_found')
    })

    it.fails('@id:companies-74-21 an admin of Sede Norte sees the people of Sede Norte and what it holds', () => {
      for (const unitPath of [SEDE_NORTE, ALMACEN_NORTE, OFICINA_NORTE])
        expect(unitVerdict(adminOfSedeNorte, seePeople(unitPath))).toBe('allowed')
    })

    it.fails('@id:companies-74-9 a member of the root is refused with 403 for the accesses of every unit', () => {
      const member = accessOf([on('member', ROOT)])
      for (const unitPath of EVERY_UNIT)
        expect(unitVerdict(member, seePeople(unitPath))).toBe('forbidden')
    })

    it.fails('@id:companies-74-2 a viewer of the root is refused with 403 for the accesses of every unit', () => {
      const viewer = accessOf([on('viewer', ROOT)])
      for (const unitPath of EVERY_UNIT)
        expect(unitVerdict(viewer, seePeople(unitPath))).toBe('forbidden')
    })

    it.fails('a viewer of the root who is also admin of Sede Sur gets not_found for Sede Norte, and sees Sede Sur', () => {
      const both = accessOf([on('viewer', ROOT), on('admin', SEDE_SUR)])
      expect(unitVerdict(both, seePeople(SEDE_NORTE))).toBe('not_found')
      expect(unitVerdict(both, seePeople(ALMACEN_NORTE))).toBe('not_found')
      expect(unitVerdict(both, seePeople(ALMACEN_SUR))).toBe('allowed')
    })

    it.fails('an admin of an inactive Sede Norte holds the action nowhere: 403, also in Almacén Norte', () => {
      const inactive = accessOf([off('admin', SEDE_NORTE)])
      for (const unitPath of [SEDE_NORTE, ALMACEN_NORTE, SEDE_SUR, ROOT])
        expect(unitVerdict(inactive, seePeople(unitPath))).toBe('forbidden')
    })

    for (const status of ['suspended', 'leaving'] as const)
      it.fails(`a ${status} admin of Sede Norte holds the action nowhere: 403 everywhere`, () => {
        const notActive = accessOf([on('admin', SEDE_NORTE)], { status })
        for (const unitPath of EVERY_UNIT) {
          expect(unitVerdict(notActive, seePeople(unitPath))).toBe('forbidden')
          expect(unitVerdict(notActive, manage(unitPath))).toBe('forbidden')
        }
      })
  })

  describe('the owner of the root', () => {
    const owner = accessOf([on('owner', ROOT)])

    it.fails('sees the people of every unit', () => {
      for (const unitPath of EVERY_UNIT)
        expect(unitVerdict(owner, seePeople(unitPath))).toBe('allowed')
    })

    it.fails('manages every unit but the root, which is a 403', () => {
      for (const unitPath of EVERY_UNIT.filter((path) => path !== ROOT))
        expect(unitVerdict(owner, manage(unitPath))).toBe('allowed')
      expect(unitVerdict(owner, manage(ROOT))).toBe('forbidden')
      expect(unitVerdict(owner, manage(ROOT, 'inside'))).toBe('allowed')
    })
  })
})
