import { describe, expect, it } from 'vitest'
import { type Access, accessNote, strongestFirst } from './access-notes'

// Ticket #410: what each access of a person adds to their others.
const unit = (id: string, parentId: string | null) => ({
  id,
  parentId,
  name: id.toUpperCase(),
  isRoot: parentId === null,
  isActive: true,
})
const UNITS = [
  unit('root', null),
  unit('a', 'root'),
  unit('a1', 'a'),
  { ...unit('a2', 'a'), isActive: false },
  unit('b', 'root'),
]
const on = (id: string, roleKey: string): Access => ({
  roleKey,
  unit: { id, name: id.toUpperCase(), isRoot: id === 'root' },
})
const noteOf = (access: Access, ...others: Access[]) =>
  accessNote(UNITS, { access, all: [access, ...others] })

describe('accessNote', () => {
  it('the owner can do everything', () => {
    expect(noteOf(on('root', 'owner'))).toEqual({ kind: 'owner' })
  })

  it('counts the active units inside', () => {
    expect(noteOf(on('a', 'admin'))).toEqual({ kind: 'inside', count: 1 })
    expect(noteOf(on('b', 'admin'))).toEqual({ kind: 'inside', count: 0 })
    expect(noteOf(on('root', 'admin'))).toEqual({ kind: 'in_company' })
  })

  it.each(['admin', 'viewer'])('is covered by the same or a stronger role above (%s)', (role) => {
    const by = on('a', 'admin')

    expect(noteOf(on('a1', role), by)).toEqual({ kind: 'covered', by })
  })

  it('is not covered by a weaker role above, nor by one beside or inside', () => {
    const inside = { kind: 'inside', count: 0 }

    expect(noteOf(on('a1', 'admin'), on('a', 'member'))).toEqual(inside)
    expect(noteOf(on('a1', 'member'), on('b', 'admin'))).toEqual(inside)
    expect(noteOf(on('a', 'member'), on('a1', 'admin'))).toEqual({ kind: 'inside', count: 1 })
  })
})

it('strongestFirst starts with the access the list shows', () => {
  const given = [on('a1', 'member'), on('b', 'viewer'), on('a', 'member'), on('b', 'admin')]

  expect(strongestFirst(UNITS, given).map(({ roleKey, unit }) => [roleKey, unit.id])).toEqual([
    ['admin', 'b'],
    ['member', 'a'],
    ['member', 'a1'],
    ['viewer', 'b'],
  ])
})
