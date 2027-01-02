import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import {
  entryText,
  languageText,
  personText,
  type T,
  targetText,
  timeZoneText,
  unitText,
  whereText,
} from '../../../../_shared/history-names'

type Value = HistoryEntry['changes'][number]['after']

const textOf = (t: T, value: Value): string => {
  if (value === null) return '—'
  if (typeof value === 'string') return value

  return 'userId' in value ? personText(t, value) : unitText(t, value)
}

const ACCESS_SENTENCES = {
  'core.members.access_given': 'record.sentences.access_given',
  'core.members.access_changed': 'record.sentences.access_changed',
  'core.members.access_removed': 'record.sentences.access_removed',
} as const

const isAccess = (action: string): action is keyof typeof ACCESS_SENTENCES =>
  Object.hasOwn(ACCESS_SENTENCES, action)

// The role a person got, changed or lost in a unit, or has again (or no longer) once it is undone.
function accessSentence(
  t: T,
  { action, entry }: { action: keyof typeof ACCESS_SENTENCES; entry: HistoryEntry },
): string {
  const { target, changes, undoes, units } = entry
  const role = changes.find(({ field }) => field === 'role')
  const nameOf = (value: Value = null) =>
    typeof value === 'string'
      ? t(`companies:shell.roles.${value}`, { defaultValue: value })
      : textOf(t, value)
  const before = nameOf(role?.before)
  const after = nameOf(role?.after)
  const about = { person: targetText(t, target), unit: whereText(t, units).first }
  if (!undoes)
    return t(ACCESS_SENTENCES[action], {
      ...about,
      before,
      after,
      role: action === 'core.members.access_removed' ? before : after,
    })
  const author = personText(t, undoes.actor)

  return role?.after
    ? t('record.sentences.undone_access_role', { ...about, author, role: after })
    : t('record.sentences.undone_access_none', { ...about, author })
}

// «Qué pasó», in one sentence that says it all without the rest of the record. An action with none of its own says the
// action, about what.
export function sentenceOf(t: T, entry: HistoryEntry): string {
  const { action, target, changes, undoes } = entry
  if (isAccess(action)) return accessSentence(t, { action, entry })
  const change = (name: string) => changes.find(({ field }) => field === name)
  const before = (name: string) => textOf(t, change(name)?.before ?? null)
  const after = (name: string) => textOf(t, change(name)?.after ?? null)
  const about = targetText(t, target)
  const parent = change('parent')?.after

  if (undoes) {
    const person = personText(t, undoes.actor)
    if (action === 'core.units.renamed')
      return t('record.sentences.undone_name', { person, value: after('name') })
    if (action === 'core.units.kind_changed')
      return t('record.sentences.undone_kind', { person, unit: about, value: after('kind') })
  }

  switch (action) {
    case 'core.company.created':
      return t('record.sentences.company_created', { company: after('name') })
    case 'core.company.renamed':
      return t('record.sentences.company_renamed', { before: before('name'), after: after('name') })
    case 'core.company.language_changed':
      return t('record.sentences.company_language_changed', {
        before: languageText(before('language')),
        after: languageText(after('language')),
      })
    case 'core.company.time_zone_changed':
      return t('record.sentences.company_time_zone_changed', {
        before: timeZoneText(t, before('time_zone')),
        after: timeZoneText(t, after('time_zone')),
      })
    case 'core.company.confirmed':
      return t('record.sentences.company_confirmed')
    case 'core.members.owner_assigned':
      return t('record.sentences.owner_assigned', { person: about })
    case 'core.members.ownership_transferred':
      return t('record.sentences.ownership_transferred', {
        before: before('owner'),
        after: after('owner'),
      })
    case 'core.members.removed':
      return t('record.sentences.member_removed', { person: about })
    case 'core.members.left':
      return t('record.sentences.member_left')
    case 'core.units.confirmed':
      return t('record.sentences.structure_confirmed')
    case 'core.units.created':
      return t('record.sentences.unit_created', { unit: after('name'), kind: after('kind') })
    case 'core.units.renamed':
      return t('record.sentences.unit_renamed', { before: before('name'), after: after('name') })
    case 'core.units.kind_changed':
      return t('record.sentences.unit_kind_changed', {
        unit: about,
        before: before('kind'),
        after: after('kind'),
      })
    case 'core.units.moved':
      return parent && typeof parent === 'object' && 'isRoot' in parent && parent.isRoot
        ? t('record.sentences.unit_moved_out', { unit: about })
        : t('record.sentences.unit_moved', { unit: about, parent: after('parent') })
    case 'core.units.deactivated':
      return t('record.sentences.unit_deactivated', { unit: about })
    case 'core.units.reactivated':
      return t('record.sentences.unit_reactivated', { unit: about })
    default:
      return t('record.sentences.other', { action: entryText(t, { action, undoes }), about })
  }
}
