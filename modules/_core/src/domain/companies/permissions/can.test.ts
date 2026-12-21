import { describe, expect, it } from 'vitest'
import {
  ACTIONS,
  ALL_ACTIONS,
  ALMACEN_NORTE,
  ALMACEN_SUR,
  accessOf,
  FINANZAS,
  loadCan,
  OFICINA_NORTE,
  off,
  on,
  ROOT,
  S,
  SEDE_NORTE,
  SEDE_SUR,
  SYSTEM_ROLES,
} from './permissions.test-support'

// Ticket #74: can(access, { action, unitPath }), whether a member may do an action on a unit, from their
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
core.history.view        RNAS     .NA.     ..A.     RNAS     .NA.     ..A.     ....      ....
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
  it('@id:companies-74-1 the grid covers every role, place, action and unit', () => {
    const all = cells()
    expect(all).toHaveLength(4 * 3 * 8 * 4)
    expect(new Set(all.map((cell) => cell.action))).toEqual(
      new Set(ALL_ACTIONS.map((action) => action.key)),
    )
  })

  it.fails('@id:companies-74-1 each role, on the root, Sede Norte and Almacén Norte, allows what the matrix says and nothing more', async () => {
    const { can } = await loadCan()

    const wrong = cells().filter(
      ({ roleKey, assignedOn, action, unit, allowed }) =>
        can(accessOf([on(roleKey, assignedOn)]), {
          action: actionByKey(action),
          unitPath: unit,
        }) !== allowed,
    )

    expect(wrong).toEqual([])
  })

  it.fails('@id:companies-74-1 the owner holds every action by rule, though no system role row names it', async () => {
    const { can } = await loadCan()
    const owner = accessOf([on('owner', ROOT)], { roles: new Map() })

    for (const action of ALL_ACTIONS)
      expect(can(owner, { action, unitPath: ROOT })).toBe(action.scope !== 'inside-only')
    expect(can(owner, { action: ACTIONS.unitsManage, unitPath: SEDE_NORTE })).toBe(true)
  })

  it.fails('@id:companies-74-1 a role key that is no system role grants nothing, and no assignment is no access', async () => {
    const { can } = await loadCan()

    for (const action of ALL_ACTIONS) {
      expect(can(accessOf([on('auditor', ROOT)]), { action, unitPath: SEDE_NORTE })).toBe(false)
      expect(can(accessOf([]), { action, unitPath: SEDE_NORTE })).toBe(false)
    }
  })
})

describe('can(): the scope of each action', () => {
  it.fails('@id:companies-74-2 a viewer of the root can no core action on any unit', async () => {
    const { can } = await loadCan()
    const viewer = accessOf([on('viewer', ROOT)])

    for (const action of ALL_ACTIONS)
      for (const unitPath of [ROOT, SEDE_NORTE, ALMACEN_NORTE, SEDE_SUR, ALMACEN_SUR, FINANZAS])
        expect(can(viewer, { action, unitPath })).toBe(false)
  })

  it.fails('@id:companies-74-3 an admin of Sede Norte manages people and history in its branch, units only inside it, never the company', async () => {
    const { can } = await loadCan()
    const admin = accessOf([on('admin', SEDE_NORTE)])
    const people = [
      ACTIONS.membersView,
      ACTIONS.membersInvite,
      ACTIONS.membersRemove,
      ACTIONS.historyView,
    ]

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
    for (const unitPath of [ROOT, SEDE_NORTE, ALMACEN_NORTE])
      expect(can(admin, { action: ACTIONS.companyEdit, unitPath })).toBe(false)
  })

  it.fails('@id:companies-74-4 an admin of the root edits the company and manages every unit but the root, never transfers nor deletes', async () => {
    const { can } = await loadCan()
    const admin = accessOf([on('admin', ROOT)])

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

  it.fails('@id:companies-74-4 inside-only never reaches the assignment’s own unit, even for the owner of the root', async () => {
    const { can } = await loadCan()

    expect(
      can(accessOf([on('owner', ROOT)]), { action: ACTIONS.unitsManage, unitPath: ROOT }),
    ).toBe(false)
    expect(
      can(accessOf([on('admin', ALMACEN_NORTE)]), {
        action: ACTIONS.unitsManage,
        unitPath: ALMACEN_NORTE,
      }),
    ).toBe(false)
  })

  it.fails('@id:companies-74-4 a company action needs an assignment on the root, whatever the role holds below', async () => {
    const { can } = await loadCan()
    const belowEverywhere = accessOf([
      on('owner', SEDE_NORTE),
      on('admin', SEDE_SUR),
      on('admin', FINANZAS),
    ])

    for (const action of [ACTIONS.companyEdit, ACTIONS.companyTransfer, ACTIONS.companyDelete])
      expect(can(belowEverywhere, { action, unitPath: ROOT })).toBe(false)
  })

  it.fails('@id:companies-74-3 a sibling whose id is a prefix of the assignment’s is not inside it', async () => {
    const { can } = await loadCan()

    expect(
      can(accessOf([on('admin', S)]), { action: ACTIONS.membersView, unitPath: SEDE_NORTE }),
    ).toBe(false)
    expect(
      can(accessOf([on('admin', S)]), { action: ACTIONS.unitsManage, unitPath: ALMACEN_NORTE }),
    ).toBe(false)
  })
})

describe('can(): union, inactive units and the membership', () => {
  it.fails('@id:companies-74-5 a viewer of the root and admin of Sede Sur is admin in Sede Sur and Almacén Sur, only sees elsewhere', async () => {
    const { can } = await loadCan()
    const both = accessOf([on('viewer', ROOT), on('admin', SEDE_SUR)])

    expect(can(both, { action: ACTIONS.membersInvite, unitPath: SEDE_SUR })).toBe(true)
    expect(can(both, { action: ACTIONS.membersInvite, unitPath: ALMACEN_SUR })).toBe(true)
    expect(can(both, { action: ACTIONS.unitsManage, unitPath: ALMACEN_SUR })).toBe(true)
    expect(can(both, { action: ACTIONS.unitsManage, unitPath: SEDE_SUR })).toBe(false)
    for (const action of ALL_ACTIONS)
      for (const unitPath of [ROOT, SEDE_NORTE, ALMACEN_NORTE, FINANZAS])
        expect(can(both, { action, unitPath })).toBe(false)
  })

  it.fails('@id:companies-74-5 the order of the assignments changes nothing', async () => {
    const { can } = await loadCan()
    const one = accessOf([on('viewer', ROOT), on('admin', SEDE_SUR)])
    const other = accessOf([on('admin', SEDE_SUR), on('viewer', ROOT)])

    for (const action of ALL_ACTIONS)
      for (const unitPath of [ROOT, SEDE_SUR, ALMACEN_SUR])
        expect(can(one, { action, unitPath })).toBe(can(other, { action, unitPath }))
  })

  it.fails('@id:companies-74-6 an admin of an inactive Sede Norte has no permission, not even in Almacén Norte', async () => {
    const { can } = await loadCan()
    const admin = accessOf([off('admin', SEDE_NORTE)])

    for (const action of ALL_ACTIONS)
      for (const unitPath of [SEDE_NORTE, ALMACEN_NORTE, OFICINA_NORTE])
        expect(can(admin, { action, unitPath })).toBe(false)
  })

  it.fails('@id:companies-74-6 an inactive assignment takes nothing from an active one', async () => {
    const { can } = await loadCan()
    const access = accessOf([off('admin', SEDE_NORTE), on('admin', ROOT)])

    expect(can(access, { action: ACTIONS.membersView, unitPath: ALMACEN_NORTE })).toBe(true)
  })

  for (const status of ['suspended', 'leaving'] as const)
    it.fails(`@id:companies-74-7 a ${status} membership can no action anywhere, even as owner of the root`, async () => {
      const { can } = await loadCan()
      const access = accessOf([on('owner', ROOT), on('admin', SEDE_NORTE)], { status })

      for (const action of ALL_ACTIONS)
        for (const unitPath of [ROOT, SEDE_NORTE, ALMACEN_NORTE, SEDE_SUR])
          expect(can(access, { action, unitPath })).toBe(false)
    })
})

describe('canInside, holdsAnywhere and branchesOf', () => {
  it.fails('@id:companies-74-3 canInside: an admin of Sede Norte creates inside Sede Norte and below, not inside the root nor Sede Sur', async () => {
    const { canInside } = await loadCan()
    const admin = accessOf([on('admin', SEDE_NORTE)])

    for (const unitPath of [SEDE_NORTE, ALMACEN_NORTE, OFICINA_NORTE])
      expect(canInside(admin, { action: ACTIONS.unitsManage, unitPath })).toBe(true)
    for (const unitPath of [ROOT, SEDE_SUR, ALMACEN_SUR, FINANZAS, S])
      expect(canInside(admin, { action: ACTIONS.unitsManage, unitPath })).toBe(false)
  })

  it.fails('@id:companies-74-4 canInside: an admin of the root creates inside the root', async () => {
    const { canInside } = await loadCan()

    expect(
      canInside(accessOf([on('admin', ROOT)]), { action: ACTIONS.unitsManage, unitPath: ROOT }),
    ).toBe(true)
  })

  it.fails('@id:companies-74-6 canInside: nothing from an inactive unit nor without an active membership', async () => {
    const { canInside } = await loadCan()

    expect(
      canInside(accessOf([off('admin', SEDE_NORTE)]), {
        action: ACTIONS.unitsManage,
        unitPath: SEDE_NORTE,
      }),
    ).toBe(false)
    expect(
      canInside(accessOf([on('admin', SEDE_NORTE)], { status: 'leaving' }), {
        action: ACTIONS.unitsManage,
        unitPath: SEDE_NORTE,
      }),
    ).toBe(false)
  })

  it.fails('@id:companies-74-9 holdsAnywhere: an admin of a branch holds the people actions, a member or a viewer none', async () => {
    const { holdsAnywhere } = await loadCan()

    expect(holdsAnywhere(accessOf([on('admin', SEDE_NORTE)]), ACTIONS.membersView)).toBe(true)
    expect(holdsAnywhere(accessOf([on('admin', ALMACEN_NORTE)]), ACTIONS.membersView)).toBe(true)
    for (const roleKey of ['member', 'viewer'])
      for (const action of ALL_ACTIONS)
        expect(holdsAnywhere(accessOf([on(roleKey, ROOT)]), action)).toBe(false)
    expect(holdsAnywhere(accessOf([on('admin', SEDE_NORTE)]), ACTIONS.companyTransfer)).toBe(false)
  })

  it.fails('@id:companies-74-8 holdsAnywhere: an assignment on an inactive unit holds nothing', async () => {
    const { holdsAnywhere } = await loadCan()

    expect(holdsAnywhere(accessOf([off('admin', SEDE_NORTE)]), ACTIONS.membersView)).toBe(false)
  })

  it.fails('@id:companies-74-21 branchesOf: the paths where the caller sees people, only on active units', async () => {
    const { branchesOf } = await loadCan()

    expect(branchesOf(accessOf([on('admin', SEDE_NORTE)]), ACTIONS.membersView)).toEqual([
      SEDE_NORTE,
    ])
    expect(
      [
        ...branchesOf(
          accessOf([on('viewer', ROOT), on('admin', SEDE_NORTE), on('admin', SEDE_SUR)]),
          ACTIONS.membersView,
        ),
      ].sort(),
    ).toEqual([SEDE_NORTE, SEDE_SUR])
    expect(
      branchesOf(accessOf([off('admin', SEDE_NORTE), on('admin', FINANZAS)]), ACTIONS.membersView),
    ).toEqual([FINANZAS])
    expect(branchesOf(accessOf([on('owner', ROOT)]), ACTIONS.membersView)).toEqual([ROOT])
  })

  it.fails('@id:companies-74-21 branchesOf: none for a member, a viewer, or a membership that is not active', async () => {
    const { branchesOf } = await loadCan()

    expect(
      branchesOf(accessOf([on('member', ROOT), on('viewer', SEDE_NORTE)]), ACTIONS.membersView),
    ).toEqual([])
    expect(
      branchesOf(accessOf([on('admin', SEDE_NORTE)], { status: 'suspended' }), ACTIONS.membersView),
    ).toEqual([])
  })
})

// The system roles of these tests are decision 1 as data; a role that grants an action gives it, whatever map.
describe('the system roles as data', () => {
  it('@id:companies-74-1 the administrator holds six actions; member and viewer none; the owner has no row', () => {
    expect(SYSTEM_ROLES.get('admin')).toHaveLength(6)
    expect(SYSTEM_ROLES.get('member')).toEqual([])
    expect(SYSTEM_ROLES.get('viewer')).toEqual([])
    expect(SYSTEM_ROLES.has('owner')).toBe(false)
  })
})
