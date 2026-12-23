import type { ListState } from '@workampo/ui/data'
import { describe, expect, it } from 'vitest'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { countsOf, hasResults, matches, stateTest, visibleRows } from './unit-filters'

const row = (over: Partial<UnitRow>): UnitRow =>
  ({
    id: 'u',
    parentId: 'root',
    name: 'Unidad',
    kind: 'Sede',
    code: null,
    isActive: true,
    isRoot: false,
    hasAdmin: false,
    manage: true,
    manageInside: true,
    ...over,
  }) as UnitRow

// The API leaves `hasAdmin` out when the person cannot see the unit's administrators.
const rowWithoutAdmin = (over: Partial<UnitRow>): UnitRow => {
  const { hasAdmin: _hidden, ...rest } = row(over)
  return rest as UnitRow
}

const initial = (): ListState => ({ q: '', sort: 'name', page: 1, pageSize: 50, f: {}, hidden: [] })

describe('structure list filters', () => {
  it('shows only active units until the person asks for the others', () => {
    const state = initial()
    const rows = [row({ id: 'a' }), row({ id: 'b', isActive: false })]
    expect(visibleRows(rows, state).map((unit) => unit.id)).toEqual(['a'])
    expect(matches(row({ isActive: false }), state)).toBe(false)
    expect(matches(row({}), state)).toBe(true)
    const all = { ...state, f: { state: ['all'] } }
    expect(visibleRows(rows, all)).toHaveLength(2)
    expect(matches(row({ isActive: false }), all)).toBe(true)
  })

  it('@id:companies-73-14 shows only the deactivated units, and no active ancestor, when asked for them', () => {
    const rows = [
      row({ id: 'a', isRoot: true, parentId: null }),
      row({ id: 'b', parentId: 'a' }),
      row({ id: 'c', parentId: 'b', isActive: false }),
    ]

    const off = visibleRows(rows, { ...initial(), f: { state: ['off'] } })

    expect(off.map((unit) => unit.id)).toEqual(['c'])
  })

  it('searches the name ignoring case and accents', () => {
    const state = { ...initial(), q: ' ALMACEN ' }
    expect(matches(row({ name: 'Almacén Norte' }), state)).toBe(true)
    expect(matches(row({ name: 'Sede Sur' }), state)).toBe(false)
  })

  it('filters by kind and by having an administrator', () => {
    const state = { ...initial(), f: { kind: ['Sede'], admin: ['without'] } }
    expect(matches(row({ kind: 'Sede', hasAdmin: false }), state)).toBe(true)
    expect(matches(row({ kind: 'Área', hasAdmin: false }), state)).toBe(false)
    expect(matches(row({ kind: 'Sede', hasAdmin: true }), state)).toBe(false)
  })

  it('leaves a unit whose administrators the person cannot see out of both administrator groups', () => {
    const hidden = rowWithoutAdmin({ id: 'out' })
    expect(matches(hidden, { ...initial(), f: { admin: ['without'] } })).toBe(false)
    expect(matches(hidden, { ...initial(), f: { admin: ['with'] } })).toBe(false)
    expect(matches(hidden, initial())).toBe(true)
    expect(countsOf([row({ id: 'a' }), row({ id: 'b', hasAdmin: true }), hidden]).admin).toEqual({
      without: 1,
      with: 1,
    })
  })

  it('tests the state group, «all» taking everything', () => {
    expect(stateTest(row({ isActive: false }), 'off')).toBe(true)
    expect(stateTest(row({ isActive: true }), 'off')).toBe(false)
    expect(stateTest(row({ isActive: false }), 'all')).toBe(true)
  })

  it('counts the units but not the company', () => {
    const counts = countsOf([
      row({ isRoot: true, kind: '' }),
      row({ id: 'a' }),
      row({ id: 'b', kind: 'Área', isActive: false }),
    ])
    expect(counts.kind).toEqual({ Sede: 1, Área: 1 })
    expect(counts.state).toEqual({ active: 1, off: 1 })
  })

  it('counts a kind named like «hidden» or like an inherited property, and only leaves hidden out of the administrator group', () => {
    const counts = countsOf([
      row({ id: 'a', kind: 'hidden' }),
      row({ id: 'b', kind: 'constructor' }),
      row({ id: 'c', kind: '__proto__' }),
      rowWithoutAdmin({ id: 'd', kind: 'constructor' }),
    ])
    expect(counts.kind?.hidden).toBe(1)
    expect(counts.kind?.constructor).toBe(2)
    expect(Object.entries(counts.kind ?? {})).toContainEqual(['__proto__', 1])
    expect(counts.admin).toEqual({ without: 3 })
  })

  it('has no results when only the company would match, so «no results» shows instead of a lone company', () => {
    const company = row({ id: 'root', isRoot: true, kind: '', hasAdmin: false })
    const state = { ...initial(), f: { admin: ['without'] } }
    expect(matches(company, state)).toBe(true)
    expect(hasResults([company, row({ id: 'a', hasAdmin: true })], state)).toBe(false)
    expect(hasResults([company, row({ id: 'b', hasAdmin: false })], state)).toBe(true)
  })
})
