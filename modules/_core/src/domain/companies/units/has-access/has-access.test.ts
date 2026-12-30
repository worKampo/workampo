import { describe, expect, it } from 'vitest'
import { hasAccess } from './has-access'

// Ticket #73, E20: a member of the company has access while one of their accesses is on an active unit.

const on = { reach: { isActive: true } }
const off = { reach: { isActive: false } }

describe('hasAccess', () => {
  it('@id:companies-73-20 one access on an active unit is enough to get in', () => {
    expect(hasAccess([on])).toBe(true)
    expect(hasAccess([off, on])).toBe(true)
  })

  it('@id:companies-73-20 with accesses only on units that are off they do not get in', () => {
    expect(hasAccess([off])).toBe(false)
    expect(hasAccess([off, off])).toBe(false)
  })

  it('@id:companies-73-20 with no access at all they do not get in', () => {
    expect(hasAccess([])).toBe(false)
  })
})
