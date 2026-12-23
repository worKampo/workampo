// Errors owned by no domain: those of the HTTP layer itself and the limit of changes any domain may answer with.
export const API_ERROR_CODES = [
  'api.malformed_json',
  'api.not_found',
  'api.body_too_large',
  'api.too_many_changes',
  'api.unexpected',
] as const

// The reference of a server failure: XXXX-XXXX in Crockford base32 (ticket 93, R1).
export const ERROR_REFERENCE = /^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/

export function isErrorReference(value: unknown): value is string {
  return typeof value === 'string' && ERROR_REFERENCE.test(value)
}
