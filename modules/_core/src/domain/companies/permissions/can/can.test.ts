import { describe, expect, it } from 'vitest'
import {
  ACTIONS,
  ALL_ACTIONS,
  ALMACEN_NORTE,
  ALMACEN_SUR,
  FINANZAS,
  OFICINA_NORTE,
  off,
  on,
  permissionsOf,
  ROOT,
  S,
  SEDE_NORTE,
  SEDE_SUR,
  SYSTEM_ROLES,
} from '../_shared/permissions.test-support'
import { branchesOf, can, canInside, holdsAnywhere } from './can'

// Ticket #74: can(permissions, { action, unitPath }), whether a member may do an action on a unit, from their
// assignments already loaded. The union of what each assignment's role grants on the unit or above it, only on
// active units, only with an active membership; `company` actions need an assignment on the root,
// `unit-and-inside` ones an assignment on the unit or above, `inside-only` ones an assignment strictly above.

// E1, written out from decision 1, not computed: each role assigned on the root (R), on Sede Norte (N) and on
// Almacén Norte (A), and for each action the units among R, N, A and Sede Sur (S) where it is allowed. A dot is
// a unit where it is not.
const MATRIX = `
                         owner@R  owner@N  owner@A  admin@R  admin@N  admin@A  member@*  viewer@*
core.members.view        RNAS     .NA.     ..A.     RNAS     .NA.     ..A.     ....      ....
core.members.invite      RNAS     .NA.     ..A.     RNAS     .NA.     ..A.     ....      ....
core.members.remove      RNAS     .NA.     ..A.     RNAS     .NA.     ..A.     ....      ....
core.units.manage        .NAS     ..A.     ....     .NAS     ..A.     ....     ....      ....
core.company.edit        RNAS     ....     ....     RNAS     ....     ....     ....      ....
core.history.view        RNAS     ....     ....     RNAS     ....     ....     ....      ....
core.company.transfer    RNAS     ....     ....     ....     ....     ....     ....      ....
core.company.delete      RNAS     ....     ....     ....     ....     ....     ....      ....
`

const PLACES = { R: ROOT, N: SEDE_NORTE, A: ALMACEN_NORTE, S: SEDE_SUR } as const
const LETTERS = ['R', 'N', 'A', 'S'] as const

type Cell = { roleKey: string; assignedOn: string; action: string; unit: string; allowed: boolean }

// Every cell of the grid: 4 roles × 3 places × 8 actions × 4 units.
function cells(): Cell[] {
  const [header, ...rows] = MATRIX.trim().split('\n')
  const columns = (header ?? '').trim().split(/\s+/)
  const result: Cell[] = []
  for (const row of rows) {
    const [action = '', ...marks] = row.trim().split(/\s+/)
    columns.forEach((column, index) => {
      const [roleKey = '', place = ''] = column.split('@')
      const places = place === '*' ? ['R', 'N', 'A'] : [place]
      for (const at of places)
        LETTERS.forEach((letter, position) => {
          result.push({
            roleKey,
            assignedOn: PLACES[at as keyof typeof PLACES],
            action,
            unit: PLACES[letter],
            allowed: marks[index]?.[position] === letter,
          })
        })
    })
  }
  return result
}

const actionByKey = (key: string) => {
  const action = ALL_ACTIONS.find((candidate) => candidate.key === key)
  if (!action) throw new Error(`no action ${key}`)
  return action
}

describe('can(): the approved matrix', () => {
  it('the grid covers every role, place, action and unit', () => {
    const all = cells()
    expect(all).toHaveLength(4 * 3 * 8 * 4)
    expect(new Set(all.map((cell) => cell.action))).toEqual(
      new Set(ALL_ACTIONS.map((action) => action.key)),
    )
  })

  it('@id:companies-74-1 each role, on the root, Sede Norte and Almacén Norte, allows what the matrix says and nothing more', () => {
    const wrong = cells().filter(
      ({ roleKey, assignedOn, action, unit, allowed }) =>
        can(permissionsOf([on(roleKey, assignedOn)]), {
          action: actionByKey(action),
          unitPath: unit,
        }) !== allowed,
    )

    expect(wrong).toEqual([])
  })

  it('the owner holds every action by rule, though no system role row names it', () => {
    const owner = permissionsOf([on('owner', ROOT)], { roles: new Map() })

    for (const action of ALL_ACTIONS)
      expect(can(owner, { action, unitPath: ROOT })).toBe(action.scope !== 'inside-only')
    expect(can(owner, { action: ACTIONS.unitsManage, unitPath: SEDE_NORTE })).toBe(true)
  })

  it('a role key that is no system role grants nothing, and no assignment is no access', () => {
    for (const action of ALL_ACTIONS) {
      expect(can(permissionsOf([on('auditor', ROOT)]), { action, unitPath: SEDE_NORTE })).toBe(
        false,
      )
      expect(can(permissionsOf([]), { action, unitPath: SEDE_NORTE })).toBe(false)
    }
  })
})

describe('can(): the scope of each action', () => {
  it('a viewer of the root can no core action on any unit', () => {
    const viewer = permissionsOf([on('viewer', ROOT)])

    for (const action of ALL_ACTIONS)
      for (const unitPath of [ROOT, SEDE_NORTE, ALMACEN_NORTE, SEDE_SUR, ALMACEN_SUR, FINANZAS])
        expect(can(viewer, { action, unitPath })).toBe(false)
  })

  it('an admin of Sede Norte manages people in its branch, units only inside it, never the company nor its history', () => {
    const admin = permissionsOf([on('admin', SEDE_NORTE)])
    const people = [ACTIONS.membersView, ACTIONS.membersInvite, ACTIONS.membersRemove]

    for (const action of people) {
      for (const unitPath of [SEDE_NORTE, ALMACEN_NORTE, OFICINA_NORTE])
        expect(can(admin, { action, unitPath })).toBe(true)
      for (const unitPath of [ROOT, SEDE_SUR, ALMACEN_SUR, FINANZAS, S])
        expect(can(admin, { action, unitPath })).toBe(false)
    }
    for (const unitPath of [ALMACEN_NORTE, OFICINA_NORTE])
      expect(can(admin, { action: ACTIONS.unitsManage, unitPath })).toBe(true)
    for (const unitPath of [SEDE_NORTE, ROOT, SEDE_SUR, ALMACEN_SUR, FINANZAS, S])
      expect(can(admin, { action: ACTIONS.unitsManage, unitPath })).toBe(false)
    for (const action of [ACTIONS.companyEdit, ACTIONS.historyView])
      for (const unitPath of [ROOT, SEDE_NORTE, ALMACEN_NORTE])
        expect(can(admin, { action, unitPath })).toBe(false)
  })

  it('@id:companies-74-4 an admin of the root edits the company and manages every unit but the root, never transfers nor deletes', () => {
    const admin = permissionsOf([on('admin', ROOT)])

    expect(can(admin, { action: ACTIONS.companyEdit, unitPath: ROOT })).toBe(true)
    for (const unitPath of [SEDE_NORTE, ALMACEN_NORTE, SEDE_SUR, ALMACEN_SUR, FINANZAS])
      expect(can(admin, { action: ACTIONS.unitsManage, unitPath })).toBe(true)
    expect(can(admin, { action: ACTIONS.unitsManage, unitPath: ROOT })).toBe(false)
    for (const action of [ACTIONS.membersView, ACTIONS.membersInvite, ACTIONS.membersRemove])
      for (const unitPath of [ROOT, SEDE_NORTE, FINANZAS])
        expect(can(admin, { action, unitPath })).toBe(true)
    for (const action of [ACTIONS.companyTransfer, ACTIONS.companyDelete])
      expect(can(admin, { action, unitPath: ROOT })).toBe(false)
  })

  it('inside-only never reaches the assignment’s own unit, even for the owner of the root', () => {
    expect(
      can(permissionsOf([on('owner', ROOT)]), { action: ACTIONS.unitsManage, unitPath: ROOT }),
    ).toBe(false)
    expect(
      can(permissionsOf([on('admin', ALMACEN_NORTE)]), {
        action: ACTIONS.unitsManage,
        unitPath: ALMACEN_NORTE,
      }),
    ).toBe(false)
  })

  it('a company action needs an assignment on the root, whatever the role holds below', () => {
    const belowEverywhere = permissionsOf([
      on('owner', SEDE_NORTE),
      on('admin', SEDE_SUR),
      on('admin', FINANZAS),
    ])

    for (const action of [
      ACTIONS.companyEdit,
      ACTIONS.historyView,
      ACTIONS.companyTransfer,
      ACTIONS.companyDelete,
    ])
      expect(can(belowEverywhere, { action, unitPath: ROOT })).toBe(false)
  })

  it('a sibling whose id is a prefix of the assignment’s is not inside it', () => {
    expect(
      can(permissionsOf([on('admin', S)]), { action: ACTIONS.membersView, unitPath: SEDE_NORTE }),
    ).toBe(false)
    expect(
      can(permissionsOf([on('admin', S)]), {
        action: ACTIONS.unitsManage,
        unitPath: ALMACEN_NORTE,
      }),
    ).toBe(false)
  })
})

describe('can(): union, inactive units and the membership', () => {
  it('@id:companies-74-5 a viewer of the root and admin of Sede Sur is admin in Sede Sur and Almacén Sur, only sees elsewhere', () => {
    const both = permissionsOf([on('viewer', ROOT), on('admin', SEDE_SUR)])

    expect(can(both, { action: ACTIONS.membersInvite, unitPath: SEDE_SUR })).toBe(true)
    expect(can(both, { action: ACTIONS.membersInvite, unitPath: ALMACEN_SUR })).toBe(true)
    expect(can(both, { action: ACTIONS.unitsManage, unitPath: ALMACEN_SUR })).toBe(true)
    expect(can(both, { action: ACTIONS.unitsManage, unitPath: SEDE_SUR })).toBe(false)
    for (const action of ALL_ACTIONS)
      for (const unitPath of [ROOT, SEDE_NORTE, ALMACEN_NORTE, FINANZAS])
        expect(can(both, { action, unitPath })).toBe(false)
  })

  it('the order of the assignments changes nothing', () => {
    const one = permissionsOf([on('viewer', ROOT), on('admin', SEDE_SUR)])
    const other = permissionsOf([on('admin', SEDE_SUR), on('viewer', ROOT)])

    for (const action of ALL_ACTIONS)
      for (const unitPath of [ROOT, SEDE_SUR, ALMACEN_SUR])
        expect(can(one, { action, unitPath })).toBe(can(other, { action, unitPath }))
  })

  it('@id:companies-74-6 an admin of an inactive Sede Norte has no permission, not even in Almacén Norte', () => {
    const admin = permissionsOf([off('admin', SEDE_NORTE)])

    for (const action of ALL_ACTIONS)
      for (const unitPath of [SEDE_NORTE, ALMACEN_NORTE, OFICINA_NORTE])
        expect(can(admin, { action, unitPath })).toBe(false)
  })

  it('an inactive assignment takes nothing from an active one', () => {
    const permissions = permissionsOf([off('admin', SEDE_NORTE), on('admin', ROOT)])

    expect(can(permissions, { action: ACTIONS.membersView, unitPath: ALMACEN_NORTE })).toBe(true)
  })

  for (const status of ['suspended', 'leaving'] as const)
    it(`@id:companies-74-7 a ${status} membership can no action anywhere, even as owner of the root`, () => {
      const permissions = permissionsOf([on('owner', ROOT), on('admin', SEDE_NORTE)], { status })

      for (const action of ALL_ACTIONS)
        for (const unitPath of [ROOT, SEDE_NORTE, ALMACEN_NORTE, SEDE_SUR])
          expect(can(permissions, { action, unitPath })).toBe(false)
    })
})

describe('canInside, holdsAnywhere and branchesOf', () => {
  it('canInside: an admin of Sede Norte creates inside Sede Norte and below, not inside the root nor Sede Sur', () => {
    const admin = permissionsOf([on('admin', SEDE_NORTE)])

    for (const unitPath of [SEDE_NORTE, ALMACEN_NORTE, OFICINA_NORTE])
      expect(canInside(admin, { action: ACTIONS.unitsManage, unitPath })).toBe(true)
    for (const unitPath of [ROOT, SEDE_SUR, ALMACEN_SUR, FINANZAS, S])
      expect(canInside(admin, { action: ACTIONS.unitsManage, unitPath })).toBe(false)
  })

  it('canInside: an admin of the root creates inside the root', () => {
    expect(
      canInside(permissionsOf([on('admin', ROOT)]), {
        action: ACTIONS.unitsManage,
        unitPath: ROOT,
      }),
    ).toBe(true)
  })

  it('canInside: nothing from an inactive unit nor without an active membership', () => {
    expect(
      canInside(permissionsOf([off('admin', SEDE_NORTE)]), {
        action: ACTIONS.unitsManage,
        unitPath: SEDE_NORTE,
      }),
    ).toBe(false)
    expect(
      canInside(permissionsOf([on('admin', SEDE_NORTE)], { status: 'leaving' }), {
        action: ACTIONS.unitsManage,
        unitPath: SEDE_NORTE,
      }),
    ).toBe(false)
  })

  it('holdsAnywhere: an admin of a branch holds the people actions, a member or a viewer none', () => {
    expect(holdsAnywhere(permissionsOf([on('admin', SEDE_NORTE)]), ACTIONS.membersView)).toBe(true)
    expect(holdsAnywhere(permissionsOf([on('admin', ALMACEN_NORTE)]), ACTIONS.membersView)).toBe(
      true,
    )
    for (const roleKey of ['member', 'viewer'])
      for (const action of ALL_ACTIONS)
        expect(holdsAnywhere(permissionsOf([on(roleKey, ROOT)]), action)).toBe(false)
    expect(holdsAnywhere(permissionsOf([on('admin', SEDE_NORTE)]), ACTIONS.companyTransfer)).toBe(
      false,
    )
  })

  it('holdsAnywhere: an assignment on an inactive unit holds nothing', () => {
    expect(holdsAnywhere(permissionsOf([off('admin', SEDE_NORTE)]), ACTIONS.membersView)).toBe(
      false,
    )
  })

  it('branchesOf: the paths where the caller sees people, only on active units', () => {
    expect(branchesOf(permissionsOf([on('admin', SEDE_NORTE)]), ACTIONS.membersView)).toEqual([
      SEDE_NORTE,
    ])
    expect(
      [
        ...branchesOf(
          permissionsOf([on('viewer', ROOT), on('admin', SEDE_NORTE), on('admin', SEDE_SUR)]),
          ACTIONS.membersView,
        ),
      ].sort(),
    ).toEqual([SEDE_NORTE, SEDE_SUR])
    expect(
      branchesOf(
        permissionsOf([off('admin', SEDE_NORTE), on('admin', FINANZAS)]),
        ACTIONS.membersView,
      ),
    ).toEqual([FINANZAS])
    expect(branchesOf(permissionsOf([on('owner', ROOT)]), ACTIONS.membersView)).toEqual([ROOT])
  })

  it('branchesOf: none for a member, a viewer, or a membership that is not active', () => {
    expect(
      branchesOf(
        permissionsOf([on('member', ROOT), on('viewer', SEDE_NORTE)]),
        ACTIONS.membersView,
      ),
    ).toEqual([])
    expect(
      branchesOf(
        permissionsOf([on('admin', SEDE_NORTE)], { status: 'suspended' }),
        ACTIONS.membersView,
      ),
    ).toEqual([])
  })
})

// The system roles of these tests are decision 1 as data; a role that grants an action gives it, whatever map.
describe('the system roles as data', () => {
  it('the administrator holds six actions; member and viewer none; the owner has no row', () => {
    expect(SYSTEM_ROLES.get('admin')).toHaveLength(6)
    expect(SYSTEM_ROLES.get('member')).toEqual([])
    expect(SYSTEM_ROLES.get('viewer')).toEqual([])
    expect(SYSTEM_ROLES.has('owner')).toBe(false)
  })
})
