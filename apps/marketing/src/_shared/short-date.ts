import type { Language } from '@workampo/i18n'

/** «29 dic 2026», the same day wherever it is read. */
export function shortDate(language: Language, date: Date) {
  return new Intl.DateTimeFormat(language, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}
