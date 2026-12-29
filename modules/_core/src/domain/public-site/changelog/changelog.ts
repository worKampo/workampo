const DATED_NAME = /^(\d{4}-\d{2}-\d{2})-[a-z0-9-]+$/

/** The day of a changelog entry, which its file's name starts with: `2027-01-15-launch` → `2027-01-15`. */
export function newsDate(name: string): Date {
  const [, day = ''] = name.match(DATED_NAME) ?? []
  const date = new Date(`${day}T00:00:00Z`)
  // A day that does not exist, such as February 30th, is either invalid or read as one of March.
  if (Number.isNaN(date.getTime()) || !date.toISOString().startsWith(day))
    throw new Error(`«${name}» is not named <date>-<slug>, such as 2027-01-15-launch`)

  return date
}

/** The entries from the newest to the oldest; two of one day, always in the same order. */
export function newestFirst<Entry extends { name: string }>(entries: readonly Entry[]): Entry[] {
  return entries.toSorted((one, other) => (one.name < other.name ? 1 : -1))
}
