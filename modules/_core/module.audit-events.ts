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
  'core.company.renamed': {
    target: 'company',
    textKey: 'history:events.company_renamed',
    undo: { from: 'nowhere', because: 'it is changed again in its field, in the settings' },
  },
  'core.company.language_changed': {
    target: 'company',
    textKey: 'history:events.company_language_changed',
    undo: { from: 'nowhere', because: 'it is changed again in its field, in the settings' },
  },
  'core.company.time_zone_changed': {
    target: 'company',
    textKey: 'history:events.company_time_zone_changed',
    undo: { from: 'nowhere', because: 'it is changed again in its field, in the settings' },
  },
  'core.company.confirmed': {
    target: 'company',
    textKey: 'history:events.company_confirmed',
    undo: { from: 'nowhere', because: 'it changes no data, and its step is done for good' },
  },
  'core.members.owner_assigned': {
    target: 'member',
    textKey: 'history:events.owner_assigned',
    undo: { from: 'nowhere', because: 'a company always has its owner' },
  },
  'core.members.ownership_transferred': {
    target: 'member',
    textKey: 'history:events.ownership_transferred',
    undo: { from: 'nowhere', because: 'the new owner may give it back' },
  },
  'core.members.invited': {
    target: 'member',
    textKey: 'history:events.member_invited',
    undo: {
      from: 'nowhere',
      because: 'its link may have been handed over; it is cancelled instead',
    },
  },
  'core.members.invitation_renewed': {
    target: 'member',
    textKey: 'history:events.invitation_renewed',
    undo: { from: 'nowhere', because: 'the link it replaced is gone' },
  },
  'core.members.invitation_cancelled': {
    target: 'member',
    textKey: 'history:events.invitation_cancelled',
    undo: { from: 'nowhere', because: 'its link is gone; the person is invited again' },
  },
  'core.members.invitation_accepted': {
    target: 'member',
    textKey: 'history:events.invitation_accepted',
    undo: { from: 'nowhere', because: 'the person is in; they are removed instead' },
  },
  'core.members.access_given': {
    target: 'member',
    textKey: 'history:events.access_given',
    undo: { from: 'toast', textKey: 'history:undone.access_given' },
  },
  'core.members.access_changed': {
    target: 'member',
    textKey: 'history:events.access_changed',
    undo: { from: 'toast', textKey: 'history:undone.access_changed' },
  },
  'core.members.access_removed': {
    target: 'member',
    textKey: 'history:events.access_removed',
    undo: { from: 'toast', textKey: 'history:undone.access_removed' },
  },
  'core.members.removed': {
    target: 'member',
    textKey: 'history:events.member_removed',
    undo: { from: 'nowhere', because: 'its accesses are gone; the person is invited again' },
  },
  'core.members.left': {
    target: 'member',
    textKey: 'history:events.member_left',
    undo: { from: 'nowhere', because: 'its accesses are gone; the person is invited again' },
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
  'core.units.confirmed': {
    target: 'company',
    textKey: 'history:events.structure_confirmed',
    undo: { from: 'nowhere', because: 'it changes no data, and its step is done for good' },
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
