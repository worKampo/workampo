import { describe, expect, it } from 'vitest'
import { dayIn } from './day-in'

describe('the day it is in a time zone', () => {
  it.each([
    // 00:30 of 2 March in the peninsula, in winter time.
    ['2027-03-01T23:30:00.000Z', '2027-03-02', '2027-03-01'],
    // 00:30 of 2 July, in summer time.
    ['2027-07-01T22:30:00.000Z', '2027-07-02', '2027-07-01'],
    ['2026-12-31T23:30:00.000Z', '2027-01-01', '2026-12-31'],
    ['2027-03-02T12:00:00.000Z', '2027-03-02', '2027-03-02'],
  ])(
    '@id:companies-809-2 at %s it is %s in the peninsula and %s in the Canary Islands',
    (...[at, madrid, canary]) => {
      expect(dayIn('Europe/Madrid', new Date(at))).toBe(madrid)
      expect(dayIn('Atlantic/Canary', new Date(at))).toBe(canary)
    },
  )
})
