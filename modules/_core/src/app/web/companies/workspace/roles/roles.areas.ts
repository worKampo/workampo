import type { RoleAction } from '#app/use-cases/companies/roles/list-roles/list-roles.hook'
import type { Role } from '#domain/companies/roles/strongest-role/strongest-role'

type Reach = RoleAction['reach'][Role] | 'read_only' | 'after_transfer'

// `text` is a key of the `roles` texts; `note`, the key of its small line, if it has one.
export type RoleRow = { id: string; text: string; note?: string; reach: Record<Role, Reach> }
export type RoleArea = { id: string; rows: RoleRow[] }

// The pages of the core each group of its actions is told under. A module's actions make an area of their own.
const CORE_AREAS: Record<string, string> = {
  'core.members': 'team',
  'core.units': 'structure',
  'core.company': 'company',
  'core.history': 'company',
}

// Told in the same row as another action: only the owner has both.
const TOLD_WITH: Record<string, string> = { 'core.company.delete': 'core.company.transfer' }

const EVERYONE = { owner: 'full', admin: 'full', member: 'full', viewer: 'full' } as const

// What everyone can do and no action says, first in its area.
const FIXED_AREAS: RoleArea[] = [
  {
    id: 'app',
    rows: [
      { id: 'use_app', text: 'fixed.use_app', reach: { ...EVERYONE, viewer: 'read_only' } },
      { id: 'leave', text: 'fixed.leave', reach: { ...EVERYONE, owner: 'after_transfer' } },
    ],
  },
  { id: 'team', rows: [] },
  {
    id: 'structure',
    rows: [{ id: 'see_structure', text: 'fixed.see_structure', reach: EVERYONE }],
  },
  { id: 'company', rows: [] },
]

function areaOf(action: string) {
  const [module = '', subject = ''] = action.split('.')

  return CORE_AREAS[`${module}.${subject}`] ?? module
}

// The areas in the order of the menu, then one for each module; a new action enters by itself (@id:companies-408-4).
export function roleAreas(actions: readonly RoleAction[]): RoleArea[] {
  const areas = FIXED_AREAS.map((area) => ({ ...area, rows: [...area.rows] }))
  for (const { action, reach } of actions) {
    if (TOLD_WITH[action]) continue
    const row = { id: action, text: `actions.${action}`, note: `notes.${action}`, reach }
    const area = areas.find(({ id }) => id === areaOf(action))
    if (area) area.rows.push(row)
    else areas.push({ id: areaOf(action), rows: [row] })
  }

  return areas.filter(({ rows }) => rows.length > 0)
}
