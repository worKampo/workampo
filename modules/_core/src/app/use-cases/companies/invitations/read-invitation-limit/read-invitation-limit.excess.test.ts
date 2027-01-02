import { describe, expect, it } from 'vitest'
import { invitationExcess } from './read-invitation-limit.excess'

const LIMIT = {
  perRequest: 5,
  perCompany: 20,
  windowSeconds: 7200,
  remaining: 10,
  people: { used: 4, max: null },
}

describe('the limit that some people pass', () => {
  it('is none while they fit, or while the limit is not known', () => {
    expect(invitationExcess(5, LIMIT)).toBeNull()
    expect(invitationExcess(500, undefined)).toBeNull()
  })

  it('is the one of a request, with how many are over', () => {
    expect(invitationExcess(7, LIMIT)).toEqual({ kind: 'request', max: 5, over: 2 })
  })

  it('is the company one when both are passed, with what is left and its period', () => {
    expect(invitationExcess(12, LIMIT)).toEqual({
      kind: 'company',
      max: 20,
      left: 10,
      over: 2,
      period: { unit: 'hours', count: 2 },
    })
  })

  it.each([
    { used: 24, left: 1 },
    { used: 25, left: 0 },
    { used: 30, left: 0 },
  ])(
    '@id:companies-827-3 is the one of people when they do not fit: $used of 25',
    ({ used, left }) => {
      expect(invitationExcess(2, { ...LIMIT, people: { used, max: 25 } })).toEqual({
        kind: 'people',
        left,
        over: 2 - left,
      })
    },
  )

  it('of several passed, is the one that leaves fewest', () => {
    const people = { used: 22, max: 25 }

    expect(invitationExcess(12, { ...LIMIT, people })).toMatchObject({ kind: 'people', left: 3 })
    expect(invitationExcess(12, { ...LIMIT, people, remaining: 2 })).toMatchObject({
      kind: 'company',
      left: 2,
    })
  })

  it.each([
    [600, { unit: 'minutes', count: 10 }],
    [3600, { unit: 'hours', count: 1 }],
    [5400, { unit: 'minutes', count: 90 }],
    [30, { unit: 'minutes', count: 1 }],
  ])('a window of %i seconds is said as %o', (windowSeconds, period) => {
    expect(invitationExcess(1, { ...LIMIT, remaining: 0, windowSeconds })).toMatchObject({ period })
  })
})
