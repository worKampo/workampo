import { expect, it } from 'vitest'
import { unitPath, unitsAbove } from './unit-path'

// Ticket #410: where a unit is, as the lists and the records of people write it.
const unit = (id: string, parentId: string | null) => ({
  id,
  parentId,
  name: id.toUpperCase(),
  isRoot: parentId === null,
  isActive: true,
})
const UNITS = [unit('root', null), unit('a', 'root'), unit('a1', 'a'), unit('a11', 'a1')]

it('unitPath goes down to the unit, without the company', () => {
  expect(unitPath(UNITS, { id: 'a11', name: 'A11' })).toBe('A › A1 › A11')
  expect(unitPath(UNITS, { id: 'a', name: 'A' })).toBe('A')
})

it('unitPath is the name alone while the tree is not known', () => {
  expect(unitPath([], { id: 'a1', name: 'A1' })).toBe('A1')
})

it('unitsAbove gives the nearest first', () => {
  expect(unitsAbove(UNITS, 'a11').map(({ id }) => id)).toEqual(['a1', 'a', 'root'])
})
