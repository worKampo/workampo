import { describe, expect, it } from 'vitest'
import {
  invitationDeadline,
  invitationExpiry,
  isInvitationExpired,
  untilNextDay,
} from './invitation-expiry'

const NOW = new Date('2026-12-26T10:00:00.000Z')

describe('the expiry of an invitation', () => {
  it('is 7 days after creating or renewing it', () => {
    expect(invitationExpiry(NOW)).toBe('2027-01-02T10:00:00.000Z')
  })

  it('comes at its very instant, not before', () => {
    const expiresAt = invitationExpiry(NOW)

    expect(isInvitationExpired(expiresAt, new Date('2027-01-02T09:59:59.999Z'))).toBe(false)
    expect(isInvitationExpired(expiresAt, new Date('2027-01-02T10:00:00.000Z'))).toBe(true)
  })
})

describe('how long a link has left', () => {
  it.each([
    ['2027-01-02T10:00:00.000Z', { state: 'pending', days: 7 }],
    ['2026-12-28T10:00:00.001Z', { state: 'pending', days: 3 }],
    ['2026-12-28T10:00:00.000Z', { state: 'expiring', days: 2 }],
    ['2026-12-26T10:00:00.001Z', { state: 'expiring', days: 1 }],
    ['2026-12-26T10:00:00.000Z', { state: 'expired', days: 0 }],
  ])('one that expires at %s is %o', (expiresAt, deadline) => {
    expect(invitationDeadline(expiresAt, NOW)).toEqual(deadline)
  })

  it.each(['2027-01-02T10:00:00.000Z', '2026-12-28T10:00:00.001Z', '2026-12-26T10:00:00.001Z'])(
    'one that expires at %s has a day less when its time comes, not before',
    (expiresAt) => {
      const { days } = invitationDeadline(expiresAt, NOW)
      const next = NOW.getTime() + untilNextDay(expiresAt, { days, now: NOW })

      expect(invitationDeadline(expiresAt, new Date(next - 1)).days).toBe(days)
      expect(invitationDeadline(expiresAt, new Date(next)).days).toBe(days - 1)
    },
  )
})
