import { defineList } from '@workampo/protocol/list-query'

// The role of someone in the company with no access on any active unit.
export const NO_ROLE = 'none'

// Strongest first: the order of the «Acceso» column.
export const MEMBER_ROLES = ['owner', 'admin', 'member', 'viewer', NO_ROLE] as const

// Empresa › Equipo. A unit is any id: one the caller does not see finds nobody.
export const membersList = defineList({
  sortable: ['name', 'role'],
  defaultSort: 'name',
  search: true,
  filters: { role: { options: MEMBER_ROLES }, unit: {} },
})
