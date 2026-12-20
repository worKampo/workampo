import { describe, expect, it } from 'vitest'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { branchOf, placeName, placeOptions } from './unit-tree'

const row = (id: string, parentId: string | null): UnitRow =>
  ({
    id,
    parentId,
    name: id.toUpperCase(),
    kind: 'Sede',
    code: null,
    isActive: true,
    isRoot: parentId === null,
    manage: true,
    manageInside: true,
  }) as UnitRow

const rows = [row('r', null), row('a', 'r'), row('b', 'a'), row('c', 'r')]

describe('structure tree helpers', () => {
  it('takes a unit with everything inside it', () => {
    expect([...branchOf(rows, 'a')]).toEqual(['a', 'b'])
  })

  it('offers active units whose inside the person manages, with their path and depth', () => {
    const options = placeOptions({ rows, exclude: branchOf(rows, 'a'), companyNote: 'Todo' })
    expect(options.map((o) => [o.id, o.depth, o.path])).toEqual([
      ['r', 0, 'R'],
      ['c', 1, 'R › C'],
    ])
    expect(options[0]?.note).toBe('Todo')
  })

  it('starts the depth at the first unit the person manages', () => {
    const own = rows.map((r) => (r.id === 'r' || r.id === 'c' ? { ...r, manageInside: false } : r))
    const options = placeOptions({ rows: own, companyNote: 'Todo' })
    expect(options.map((o) => [o.id, o.depth])).toEqual([
      ['a', 0],
      ['b', 1],
    ])
  })

  it('names a place, empty when it is not there', () => {
    expect(placeName(rows, 'a')).toBe('A')
    expect(placeName(rows, null)).toBe('')
  })
})
