import { defineActions } from '#domain/companies/permissions/actions/actions'

export { coreAuditEvents } from './module.audit-events'
export { coreLimits } from './module.limits'

// The core as a module (ADR-0097): its id prefixes its tables, actions, features and menu.
// Plain data, so the API and the web can both read it.
const id = 'core'

// The core's actions with their scope (#74, decision 1): the rows of the approved matrix that are actions. The
// owner holds them all by a rule in code; the other system roles, by their rows in DB_GLOBAL.
const actions = defineActions(id, {
  'core.members.view': 'unit-and-inside',
  'core.members.invite': 'unit-and-inside',
  'core.members.remove': 'unit-and-inside',
  'core.units.manage': 'inside-only',
  'core.company.edit': 'company',
  'core.history.view': 'company',
  'core.company.transfer': 'company',
  'core.company.delete': 'company',
})

export const coreModule = { id, actions } as const
