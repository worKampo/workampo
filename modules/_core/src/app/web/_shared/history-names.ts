import { LANGUAGE_NAMES } from '@workampo/i18n'
import type { TFunction } from 'i18next'
import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import type { AuditUndo } from '#domain/_shared/audit-event/audit-event'
import type { TimeZone } from '#domain/companies/countries/countries'
import { coreAuditEvents } from '#module'

export type T = TFunction<'history'>
type Unit = HistoryEntry['units'][number]
type Texts = Record<string, { textKey: string; undo: AuditUndo } | undefined>

const AREAS = {
  support: 'areas.support',
  'core.company': 'areas.company',
  'core.members': 'areas.members',
  'core.units': 'areas.units',
} as const

// Only the names listed count, not what every object has (`toString`): the address brings actions and areas too.
const eventOf = (action: string) =>
  Object.hasOwn(coreAuditEvents, action) ? (coreAuditEvents as Texts)[action] : undefined

// The short verb of what was done, the text the event's module declares. An event no module declares any more (or not
// yet in this version of the web) still has its line.
export function actionText(t: T, action: string): string {
  const event = eventOf(action)

  return event ? t(event.textKey as 'events.unit_moved') : t('events.other')
}

// The verb of an entry: one that undid another says that.
export function entryText(t: T, { action, undoes }: Pick<HistoryEntry, 'action' | 'undoes'>) {
  const undo = undoes && eventOf(action)?.undo

  return undo && undo.from !== 'nowhere'
    ? t(undo.textKey as 'events.unit_moved')
    : actionText(t, action)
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

// A language by its own name; one this version of the web does not have, by its code.
export const languageText = (language: string): string =>
  Object.hasOwn(LANGUAGE_NAMES, language)
    ? LANGUAGE_NAMES[language as keyof typeof LANGUAGE_NAMES]
    : language

const TIME_ZONES = {
  'Europe/Madrid': 'companies:time_zones.peninsula',
  'Atlantic/Canary': 'companies:time_zones.canary',
} as const satisfies Record<TimeZone, string>

// The text with the name of a time zone; none for one this version of the web does not have.
export const timeZoneKey = (timeZone: string) =>
  Object.hasOwn(TIME_ZONES, timeZone) ? TIME_ZONES[timeZone as TimeZone] : undefined

// A time zone as the settings name it; one this version of the web does not have, by its code.
export function timeZoneText(t: T, timeZone: string): string {
  const key = timeZoneKey(timeZone)

  return key ? t(key, { defaultValue: timeZone }) : timeZone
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
