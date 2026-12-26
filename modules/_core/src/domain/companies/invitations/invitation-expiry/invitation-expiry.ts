const INVITATION_DAYS = 7
const DAY_MS = 24 * 60 * 60 * 1000

// When a link created or renewed now stops working.
export const invitationExpiry = (now: Date): string =>
  new Date(now.getTime() + INVITATION_DAYS * DAY_MS).toISOString()

export const isInvitationExpired = (expiresAt: string, now: Date): boolean =>
  Date.parse(expiresAt) <= now.getTime()

const SOON_DAYS = 2

export type InvitationDeadline =
  | { state: 'pending' | 'expiring'; days: number }
  | { state: 'expired'; days: 0 }

// How long a link has left, in days begun: «Caduca pronto» in its last two.
export function invitationDeadline(expiresAt: string, now: Date): InvitationDeadline {
  if (isInvitationExpired(expiresAt, now)) return { state: 'expired', days: 0 }
  const days = Math.ceil((Date.parse(expiresAt) - now.getTime()) / DAY_MS)

  return { state: days <= SOON_DAYS ? 'expiring' : 'pending', days }
}

// How long until a link with those days left has one less.
export const untilNextDay = (expiresAt: string, { days, now }: { days: number; now: Date }) =>
  Date.parse(expiresAt) - (days - 1) * DAY_MS - now.getTime()
