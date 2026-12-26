const INVITATION_DAYS = 7
const DAY_MS = 24 * 60 * 60 * 1000

// When a link created or renewed now stops working.
export const invitationExpiry = (now: Date): string =>
  new Date(now.getTime() + INVITATION_DAYS * DAY_MS).toISOString()

export const isInvitationExpired = (expiresAt: string, now: Date): boolean =>
  Date.parse(expiresAt) <= now.getTime()
