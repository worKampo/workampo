import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import { entryText, personText, type T, targetText, unitText } from '../../_shared/history-names'

type Value = HistoryEntry['changes'][number]['after']

const textOf = (t: T, value: Value): string => {
  if (value === null) return '—'
  if (typeof value === 'string') return value

  return 'userId' in value ? personText(t, value) : unitText(t, value)
}

// «Qué pasó», in one sentence that says it all without the rest of the record. An action with none of its own says the
// action, about what.
export function sentenceOf(t: T, { action, target, changes, undoes }: HistoryEntry): string {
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
    case 'core.members.owner_assigned':
      return t('record.sentences.owner_assigned', { person: about })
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
