import { defineAuditEvents } from '#domain/_shared/audit-event/audit-event'
import { defineActions } from '#domain/companies/permissions/actions/actions'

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
  'core.history.view': 'unit-and-inside',
  'core.company.transfer': 'company',
  'core.company.delete': 'company',
})

// What the core writes in the company history, each event with what it is about and its text. The ticket that
// builds a change declares its event here. Apart from `coreModule` and marked pure, so the web's first load, which reads
// the module's actions, leaves them out.
export const coreAuditEvents = /* @__PURE__ */ defineAuditEvents(id, {
  'core.company.created': { target: 'company', textKey: 'history:events.company_created' },
  'core.members.owner_assigned': { target: 'member', textKey: 'history:events.owner_assigned' },
  'core.units.created': { target: 'unit', textKey: 'history:events.unit_created' },
  'core.units.renamed': { target: 'unit', textKey: 'history:events.unit_renamed' },
  'core.units.kind_changed': { target: 'unit', textKey: 'history:events.unit_kind_changed' },
  'core.units.moved': { target: 'unit', textKey: 'history:events.unit_moved' },
  'core.units.deactivated': { target: 'unit', textKey: 'history:events.unit_deactivated' },
  'core.units.reactivated': { target: 'unit', textKey: 'history:events.unit_reactivated' },
})

export const coreModule = { id, actions } as const
