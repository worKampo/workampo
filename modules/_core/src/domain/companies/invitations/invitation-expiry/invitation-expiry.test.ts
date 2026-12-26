import { describe, expect, it } from 'vitest'
import { invitationExpiry, isInvitationExpired } from './invitation-expiry'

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
