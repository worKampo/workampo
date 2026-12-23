const DAY_MS = 24 * 60 * 60 * 1000

// The calendar day in the person's time zone, as a number that grows by one each day (a day of 23 or 25 hours too).
const dayOf = (date: Date) =>
  Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS)

const capital = (text: string, language: string) =>
  text.charAt(0).toLocaleUpperCase(language) + text.slice(1)

// When something happened, for a cell of a list: «Hoy, 10:42», «Ayer, 09:30», «9 dic, 16:12», with the year when it
// is another one. In the person's language and time zone.
export function shortDateTime(date: Date, { language, now }: { language: string; now: Date }) {
  const time = { hour: '2-digit', minute: '2-digit' } as const
  const ago = dayOf(now) - dayOf(date)
  if (ago === 0 || ago === 1) {
    const day = new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(-ago, 'day')

    return `${capital(day, language)}, ${new Intl.DateTimeFormat(language, time).format(date)}`
  }
  const year = date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' as const }

  return new Intl.DateTimeFormat(language, {
    day: 'numeric',
    month: 'short',
    ...year,
    ...time,
  }).format(date)
}

// The exact moment, for the tooltip of a short date: «13 dic 2026, 10:42:18».
export const exactDateTime = (date: Date, language: string) =>
  new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'medium' }).format(date)
