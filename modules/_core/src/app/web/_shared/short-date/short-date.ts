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

const UNITS = [
  ['year', 365 * DAY_MS],
  ['month', 30 * DAY_MS],
  ['day', DAY_MS],
  ['hour', DAY_MS / 24],
  ['minute', DAY_MS / 24 / 60],
] as const

// How long ago, for the tooltip of an exact date: «Hace 3 días»; `inside` a phrase, «hace 3 días», and «ahora» in its
// first minute.
export function timeAgo(
  date: Date,
  { language, now, inside = false }: { language: string; now: Date; inside?: boolean },
) {
  const gone = Math.max(0, now.getTime() - date.getTime())
  if (inside && gone < 60_000)
    return new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(0, 'second')
  const [unit, length] = UNITS.find(([, size]) => gone >= size) ?? (['minute', 60_000] as const)
  const format = new Intl.RelativeTimeFormat(language)

  const ago = format.format(-Math.floor(gone / length), unit)

  return inside ? ago : capital(ago, language)
}

// The day something happened, inside a phrase: «hoy», «ayer», «hace 3 días».
export const daysAgo = (date: Date, { language, now }: { language: string; now: Date }) =>
  new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(
    Math.min(0, dayOf(date) - dayOf(now)),
    'day',
  )

// A moment close to today inside a phrase, in words and with its date: «mañana, 9 dic», with the year when it is another
// one, and with the time when less than a day is left: «hoy, 9 dic, 18:00».
export function nearDay(date: Date, { language, now }: { language: string; now: Date }) {
  const words = new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(
    dayOf(date) - dayOf(now),
    'day',
  )
  const year = date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' as const }
  const time =
    date.getTime() - now.getTime() < DAY_MS ? ({ hour: '2-digit', minute: '2-digit' } as const) : {}
  const day = new Intl.DateTimeFormat(language, {
    day: 'numeric',
    month: 'short',
    ...year,
    ...time,
  }).format(date)

  return `${words}, ${day}`
}

// Today over the greeting of a home, in full and with no year: «Lunes, 14 de diciembre».
export const longDay = (date: Date, language: string) =>
  capital(
    new Intl.DateTimeFormat(language, { weekday: 'long', day: 'numeric', month: 'long' }).format(
      date,
    ),
    language,
  )

// The day alone, always with its year: «2 mar 2026».
export const mediumDate = (date: Date, language: string) =>
  new Intl.DateTimeFormat(language, { dateStyle: 'medium' }).format(date)
