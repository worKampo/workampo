import type { T } from '../../../_shared/history-names'

// `f.period` in the address: a number of days back, or the person's own days, `<from>..<to>`, both in and either may be
// missing.
export const DEFAULT_PERIOD = '30'
// `1` is today. Each one widens to the next.
export const PERIODS = ['1', '7', DEFAULT_PERIOD, '90']

const HOUR_MS = 60 * 60 * 1000
const DAY = String.raw`(\d{4})-(\d{2})-(\d{2})`
const RANGE = new RegExp(`^(?:${DAY})?\\.\\.(?:${DAY})?$`)

// A local day, undefined when the calendar has none like it (30 February).
function dayOf(parts: (string | undefined)[]): Date | undefined {
  const [year = 0, month = 0, day = 0] = parts.map(Number)
  const date = new Date(year, month - 1, day)

  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? date
    : undefined
}

// The first and the last day of the person's own period, in order whichever way they were written.
export function rangeOf(period: string): { from?: Date; to?: Date } | undefined {
  const parts = RANGE.exec(period)?.slice(1)
  if (!parts) return undefined
  const from = dayOf(parts.slice(0, 3))
  const to = dayOf(parts.slice(3))
  if (from && to) return from <= to ? { from, to } : { from: to, to: from }
  if (from) return { from }

  return to && { to }
}

// The instants the API is asked for; none is its own last 30 days. A start in days is kept to the hour, so what the
// route loads and what the page asks for next are the same.
export function spanOf(period: string, now: Date): { from?: string; to?: string } {
  if (period === DEFAULT_PERIOD) return {}
  if (period === '1') {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())

    return { from: today.toISOString() }
  }
  const range = rangeOf(period)
  if (!range) {
    const start = now.getTime() - Number(period) * 24 * HOUR_MS

    return { from: new Date(start - (start % HOUR_MS)).toISOString() }
  }
  const { from = new Date(0), to } = range
  if (!to) return { from: from.toISOString() }
  const after = new Date(to.getFullYear(), to.getMonth(), to.getDate() + 1)

  return { from: from.toISOString(), to: after.toISOString() }
}

// The period a list that has ended can go on to; none from the widest, nor from the person's own days.
export function widerThan(period: string): string | undefined {
  const at = PERIODS.indexOf(period)

  return at === -1 ? undefined : PERIODS[at + 1]
}

// «1–5 dic 2026», «Desde 1 dic 2026».
export function rangeText(t: T, { period, language }: { period: string; language: string }) {
  const range = rangeOf(period)
  if (!range) return undefined
  const { from, to } = range
  const format = new Intl.DateTimeFormat(language, { dateStyle: 'medium' })
  if (from && to) return format.formatRange(from, to)

  return from
    ? t('filters.since', { date: format.format(from) })
    : t('filters.until', { date: format.format(to) })
}
