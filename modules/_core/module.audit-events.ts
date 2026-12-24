import { defineAuditEvents } from '#domain/_shared/audit-event/audit-event'

// What the core writes in the company history, each event with what it is about, its text and how it is undone. The
// ticket that builds a change declares its event here. Everyone reads it from `module.ts`; its own file keeps it out of
// the web's first load, which reads the module's actions.
export const coreAuditEvents = /* @__PURE__ */ defineAuditEvents('core', {
  'core.company.created': {
    target: 'company',
    textKey: 'history:events.company_created',
    undo: { from: 'nowhere', because: 'a company is deleted, with its own flow' },
  },
  'core.members.owner_assigned': {
    target: 'member',
    textKey: 'history:events.owner_assigned',
    undo: { from: 'nowhere', because: 'a company always has its owner' },
  },
  'core.units.created': {
    target: 'unit',
    textKey: 'history:events.unit_created',
    undo: { from: 'nowhere', because: 'a unit is deactivated, not deleted' },
  },
  'core.units.renamed': {
    target: 'unit',
    textKey: 'history:events.unit_renamed',
    undo: { from: 'toast-and-history', textKey: 'history:undone.unit_name' },
  },
  'core.units.kind_changed': {
    target: 'unit',
    textKey: 'history:events.unit_kind_changed',
    undo: { from: 'toast-and-history', textKey: 'history:undone.unit_kind' },
  },
  'core.units.moved': {
    target: 'unit',
    textKey: 'history:events.unit_moved',
    undo: {
      from: 'nowhere',
      because: 'moving back changes who has access, which its preview asks first',
    },
  },
  'core.units.deactivated': {
    target: 'unit',
    textKey: 'history:events.unit_deactivated',
    undo: { from: 'nowhere', because: 'it is reactivated from its record' },
  },
  'core.units.reactivated': {
    target: 'unit',
    textKey: 'history:events.unit_reactivated',
    undo: { from: 'nowhere', because: 'it is deactivated from its record, which asks first' },
  },
})
