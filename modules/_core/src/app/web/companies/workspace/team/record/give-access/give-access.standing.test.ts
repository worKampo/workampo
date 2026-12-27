import { describe, expect, it } from 'vitest'
import type { Access } from '../access-notes/access-notes'
import { standingOf } from './give-access.standing'

const unit = (id: string, parentId: string | null) => ({
  id,
  parentId,
  name: id,
  isRoot: parentId === null,
  isActive: true,
})
const UNITS = [unit('root', null), unit('norte', 'root'), unit('almacen', 'norte')]

const access = (roleKey: string, id: string): Access => ({
  roleKey,
  unit: { id, name: id, isRoot: id === 'root' },
})

const giving = (given: Access, ...all: Access[]) => standingOf(UNITS, { access: given, all })

describe('standingOf', () => {
  it('@id:companies-413-2 the same role in the same unit is repeated', () => {
    expect(giving(access('member', 'norte'), access('member', 'norte'))).toEqual({
      kind: 'repeated',
    })
  })

  it.each(['admin', 'viewer'])(
    '@id:companies-413-13 the role %s where they have another one changes it',
    (role) => {
      const from = access('member', 'norte')

      expect(giving(access(role, 'norte'), from)).toEqual({ kind: 'changes', from })
    },
  )

  it('changes the one of that unit even when another above covers it', () => {
    const from = access('viewer', 'norte')

    expect(giving(access('member', 'norte'), access('admin', 'root'), from)).toEqual({
      kind: 'changes',
      from,
    })
  })

  it('@id:companies-413-3 the same or less than one above is covered', () => {
    const by = access('admin', 'root')

    expect(giving(access('member', 'almacen'), by)).toEqual({ kind: 'covered', by })
  })

  it('more than the one above, or above what they have, is new', () => {
    expect(giving(access('admin', 'almacen'), access('member', 'norte'))).toEqual({ kind: 'new' })
    expect(giving(access('admin', 'root'), access('member', 'norte'))).toEqual({ kind: 'new' })
  })
})
