import { describe, expect, it } from 'vitest'
import { isTimeZoneOf, timeZonesOf } from './countries'

describe('the time zones of a country', () => {
  it('Spain has two, the one of the peninsula first', () => {
    expect(timeZonesOf('ES')).toEqual(['Europe/Madrid', 'Atlantic/Canary'])
  })

  it('@id:companies-809-4 one of another country, or written another way, is not of it', () => {
    expect(isTimeZoneOf('ES', 'Atlantic/Canary')).toBe(true)
    for (const other of ['America/Santiago', 'europe/madrid', 'UTC', ''])
      expect(isTimeZoneOf('ES', other)).toBe(false)
  })
})
