import type { TFunction } from 'i18next'
import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import { coreAuditEvents } from '#module'

export type T = TFunction<'history'>
type Unit = HistoryEntry['units'][number]
type Texts = Record<string, { textKey: string } | undefined>

const AREAS = {
  support: 'areas.support',
  'core.company': 'areas.company',
  'core.members': 'areas.members',
  'core.units': 'areas.units',
} as const

// The short verb of what was done, the text the event's module declares. An event no module declares any more (or not
// yet in this version of the web) still has its line. The address brings actions and areas too: only the names listed
// count, not what every object has (`toString`).
export function actionText(t: T, action: string): string {
  const event = Object.hasOwn(coreAuditEvents, action)
    ? (coreAuditEvents as Texts)[action]
    : undefined

  return event ? t(event.textKey as 'events.unit_moved') : t('events.other')
}

export function areaText(t: T, area: string): string {
  return Object.hasOwn(AREAS, area) ? t(AREAS[area as keyof typeof AREAS]) : t('areas.other')
}

// A deleted account has no name left; someone still here, or who left, may never have given one.
export function personText(t: T, person: { name: string | null; state: string }): string {
  if (person.state === 'deleted') return t('people.deleted')

  return person.name ?? t('people.unnamed')
}

// The root is the whole company.
export function unitText(t: T, unit: Unit): string {
  return unit.isRoot ? t('where.company') : (unit.name ?? t('target.unnamed_unit'))
}

// Who or what the change is about: a person, a unit or the company.
export function targetText(t: T, target: HistoryEntry['target']): string {
  if (target.type === 'member') return personText(t, target)
  if (target.type === 'company') return t('target.company')

  return target.name ?? t('target.unnamed_unit')
}

// Where: the first unit and how many more («Finanzas +1»), with the names of all. The root is the
// whole company, and so is a change that touches no unit, as what support does.
export function whereText(t: T, units: HistoryEntry['units']) {
  const [first, ...others] = units
  if (!first) return { first: t('where.company'), others: 0, all: [] }

  return {
    first: unitText(t, first),
    others: others.length,
    all: units.map((unit) => ({ id: unit.id, name: unitText(t, unit) })),
  }
}
