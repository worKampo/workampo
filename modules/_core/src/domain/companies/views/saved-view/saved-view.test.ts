import { describe, expect, it } from 'vitest'
import { parseViewName, VIEW_NAME_MAX, viewKeySchema, viewStateSchema } from './saved-view'

const STATE = { q: '', sort: '-createdAt', pageSize: 50, hidden: ['area'], f: { period: ['7'] } }

describe('parseViewName', () => {
  it('@id:companies-356-2 trims it, joins its accents and counts it by character', () => {
    expect(parseViewName('  Gestio\u0301n ')).toEqual({ ok: true, value: 'Gesti\u00f3n' })
    expect(parseViewName('📦'.repeat(VIEW_NAME_MAX)).ok).toBe(true)
    expect(parseViewName('📦'.repeat(VIEW_NAME_MAX + 1))).toEqual({ ok: false, reason: 'too_long' })
    expect(parseViewName(' \t ')).toEqual({ ok: false, reason: 'required' })
  })
})

describe('viewStateSchema', () => {
  it('@id:companies-356-1 keeps what the table set as it is, whatever filters it names', () => {
    expect(viewStateSchema.parse(STATE)).toEqual(STATE)
  })

  it('@id:companies-356-1 refuses another page size, an unknown key and one too big as a whole', () => {
    const long = Array.from({ length: 100 }, (_, nth) => `${nth}`.padEnd(200, 'x'))

    expect(viewStateSchema.safeParse({ ...STATE, pageSize: 30 }).success).toBe(false)
    expect(viewStateSchema.safeParse({ ...STATE, page: 2 }).success).toBe(false)
    expect(viewStateSchema.safeParse({ ...STATE, f: { kind: long } }).success).toBe(false)
  })
})

describe('viewKeySchema', () => {
  it('@id:companies-356-6 takes the id of a saved view and of a predefined one', () => {
    expect(viewKeySchema.safeParse(crypto.randomUUID()).success).toBe(true)
    expect(viewKeySchema.safeParse('no-admin').success).toBe(true)
    expect(viewKeySchema.safeParse('').success).toBe(false)
  })
})
