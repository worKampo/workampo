import { describe, expect, it } from 'vitest'
import { ALL_ACTIONS, SYSTEM_ROLES } from '../../permissions/_shared/permissions.test-support'
import { reachOfRoles } from './role-reach'

// Ticket #408: what each role can do and how far, from the actions and the permissions stored for each role.

const NOBODY_ELSE = { member: 'none', viewer: 'none' }

describe('reachOfRoles', () => {
  it('@id:companies-408-1 says the approved matrix, action by action, with the reach of each scope', () => {
    const matrix = Object.fromEntries(
      reachOfRoles(SYSTEM_ROLES, ALL_ACTIONS).map(({ action, reach }) => [action, reach]),
    )

    expect(matrix).toEqual({
      'core.members.view': { owner: 'full', admin: 'unit_and_inside', ...NOBODY_ELSE },
      'core.members.invite': { owner: 'full', admin: 'unit_and_inside', ...NOBODY_ELSE },
      'core.members.remove': { owner: 'full', admin: 'unit_and_inside', ...NOBODY_ELSE },
      'core.units.manage': { owner: 'full', admin: 'inside_only', ...NOBODY_ELSE },
      'core.company.edit': { owner: 'full', admin: 'company', ...NOBODY_ELSE },
      'core.history.view': { owner: 'full', admin: 'company', ...NOBODY_ELSE },
      'core.company.transfer': { owner: 'full', admin: 'none', ...NOBODY_ELSE },
      'core.company.delete': { owner: 'full', admin: 'none', ...NOBODY_ELSE },
    })
  })

  it('@id:companies-408-4 a new action, also of another module, comes out by itself', () => {
    const roles = new Map([...SYSTEM_ROLES, ['member', ['ganado.animals.edit']]] as const)

    const rows = reachOfRoles(roles, [{ key: 'ganado.animals.edit', scope: 'unit-and-inside' }])

    expect(rows).toEqual([
      {
        action: 'ganado.animals.edit',
        reach: { owner: 'full', admin: 'none', member: 'unit_and_inside', viewer: 'none' },
      },
    ])
  })
})
