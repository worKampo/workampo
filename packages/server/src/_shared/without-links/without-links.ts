// What follows `/invite/` in an address, encoded or not, whatever it is.
const INVITATION = /(\/|%2F)invite(\/|%2F)[^\s/?#"'<>&]+/gi

// The same value with the link of any invitation taken out of its texts, at any depth: the link is a key.
export function withoutLinks<T>(value: T): T {
  return scrub(value) as T
}

function scrub(value: unknown): unknown {
  if (typeof value === 'string') return value.replace(INVITATION, '$1invite$2[link]')
  if (Array.isArray(value)) return value.map(scrub)
  if (value === null || typeof value !== 'object') return value

  return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, scrub(inner)]))
}
