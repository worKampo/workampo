import { describe, expect, it } from 'vitest'
import { type HeldAccess, mainAccess } from './main-access'

const on = (unitName: string, unitPath: string) => ({ unitName, unitPath, unitIsActive: true })
const ROOT = on('Northwind Logistics', 'r/')
const NORTE = on('Sede Norte', 'r/sn/')
const ALMACEN = on('Almacén Norte', 'r/sn/an/')
const SUR = on('Sede Sur', 'r/ss/')
const access = (roleKey: string, unit: ReturnType<typeof on>): HeldAccess => ({ roleKey, ...unit })

describe('mainAccess', () => {
  it('@id:companies-770-1 the one on the whole company has no unit', () => {
    expect(mainAccess([access('owner', ROOT)])).toEqual({ role: 'owner', unit: null, more: 0 })
  })

  it('@id:companies-770-2 the only one says its unit', () => {
    expect(mainAccess([access('admin', NORTE)])).toEqual({
      role: 'admin',
      unit: 'Sede Norte',
      more: 0,
    })
  })

  it('@id:companies-770-4 the strongest wins, whatever the order, and the others are counted', () => {
    const held = [access('viewer', SUR), access('member', ALMACEN)]
    const expected = { role: 'member', unit: 'Almacén Norte', more: 1 }

    expect(mainAccess(held)).toEqual(expected)
    expect(mainAccess(held.toReversed())).toEqual(expected)
  })

  it('@id:companies-770-4 the whole company goes before a stronger one below it', () => {
    expect(mainAccess([access('admin', NORTE), access('viewer', ROOT)])).toEqual({
      role: 'viewer',
      unit: null,
      more: 1,
    })
  })

  it('with the same role, the nearest to the company and then the first by name', () => {
    expect(mainAccess([access('member', ALMACEN), access('member', SUR)])?.unit).toBe('Sede Sur')
    expect(mainAccess([access('member', SUR), access('member', NORTE)])?.unit).toBe('Sede Norte')
  })

  it('one on a unit that is off, or with a key that is not a role, counts for nothing', () => {
    const off = { ...access('admin', NORTE), unitIsActive: false }

    expect(mainAccess([off, access('viewer', SUR), access('superadmin', NORTE)])).toEqual({
      role: 'viewer',
      unit: 'Sede Sur',
      more: 0,
    })
    expect(mainAccess([off])).toBeUndefined()
    expect(mainAccess([])).toBeUndefined()
  })
})
