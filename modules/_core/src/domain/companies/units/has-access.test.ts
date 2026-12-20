import { describe, expect, it } from 'vitest'
import { hasAccess } from './has-access'

// Ticket #73, E20: a member of the company has access while one of their assignments is on an active unit.

describe('hasAccess', () => {
  it('@id:companies-73-20 one assignment on an active unit is access', () => {
    expect(hasAccess([{ unitIsActive: true }])).toBe(true)
    expect(hasAccess([{ unitIsActive: false }, { unitIsActive: true }])).toBe(true)
  })

  it('@id:companies-73-20 only assignments on units that are off is no access', () => {
    expect(hasAccess([{ unitIsActive: false }])).toBe(false)
    expect(hasAccess([{ unitIsActive: false }, { unitIsActive: false }])).toBe(false)
  })

  it('@id:companies-73-20 no assignments at all is no access', () => {
    expect(hasAccess([])).toBe(false)
  })
})
