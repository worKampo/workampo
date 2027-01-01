import type { TimeZone } from '../countries/countries'

// The day it is in a time zone at an instant, as dates without time are kept: `YYYY-MM-DD`. Never the day of the
// device or of the server, which may already be another.
export function dayIn(timeZone: TimeZone, at: Date): string {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(at)
  const part = (type: 'year' | 'month' | 'day') => parts.find((each) => each.type === type)?.value

  return `${part('year')}-${part('month')}-${part('day')}`
}
