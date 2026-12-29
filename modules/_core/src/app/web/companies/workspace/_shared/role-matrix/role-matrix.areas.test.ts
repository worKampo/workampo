import { describe, expect, it } from 'vitest'
import { roleAreas } from './role-matrix.areas'

const REACH = { owner: 'full', admin: 'none', member: 'none', viewer: 'none' } as const

const areasOf = (...actions: string[]) =>
  roleAreas(actions.map((action) => ({ action, reach: REACH }))).map(({ id, rows }) => ({
    id,
    rows: rows.map((row) => row.id),
  }))

describe('roleAreas', () => {
  it('@id:companies-408-4 a module adds one area of its own, after those of the core, with all its actions', () => {
    expect(
      areasOf('ganado.animals.edit', 'core.members.view', 'ganado.farms.view', 'riego.zones.edit'),
    ).toEqual([
      { id: 'app', rows: ['use_app', 'leave'] },
      { id: 'team', rows: ['core.members.view'] },
      { id: 'structure', rows: ['see_structure'] },
      { id: 'ganado', rows: ['ganado.animals.edit', 'ganado.farms.view'] },
      { id: 'riego', rows: ['riego.zones.edit'] },
    ])
  })
})
