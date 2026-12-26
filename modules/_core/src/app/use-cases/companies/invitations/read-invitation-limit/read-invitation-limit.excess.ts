import type { readInvitationLimit } from '../../_api/invitations.api'

export type InvitationLimit = Awaited<ReturnType<typeof readInvitationLimit>>

export type InvitationExcess =
  | { kind: 'company'; max: number; left: number; over: number; period: Period }
  | { kind: 'request'; max: number; over: number }
type Period = { unit: 'hours' | 'minutes'; count: number }

const HOUR = 3600

// Whole hours as hours; the rest, in minutes begun.
const periodOf = (seconds: number): Period =>
  seconds >= HOUR && seconds % HOUR === 0
    ? { unit: 'hours', count: seconds / HOUR }
    : { unit: 'minutes', count: Math.ceil(seconds / 60) }

// The limit that `count` people pass, if any. Passing both, the company's: taking out only what one request takes would
// not be enough.
export function invitationExcess(
  count: number,
  limit: InvitationLimit | undefined,
): InvitationExcess | null {
  if (!limit) return null
  const { perCompany, perRequest, remaining, windowSeconds } = limit
  if (count > remaining)
    return {
      kind: 'company',
      max: perCompany,
      left: remaining,
      over: count - remaining,
      period: periodOf(windowSeconds),
    }

  return count > perRequest ? { kind: 'request', max: perRequest, over: count - perRequest } : null
}
