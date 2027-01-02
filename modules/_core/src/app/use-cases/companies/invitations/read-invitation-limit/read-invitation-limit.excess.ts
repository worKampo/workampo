import { roomIn, type Usage } from '#domain/_shared/platform-setting/platform-setting'
import type { readInvitationLimit } from '../../_api/invitations.api'

export type InvitationLimit = Awaited<ReturnType<typeof readInvitationLimit>>

export type InvitationExcess =
  | { kind: 'people'; left: number; over: number }
  | { kind: 'company'; max: number; left: number; over: number; period: Period }
  | { kind: 'request'; max: number; over: number }
type Period = { unit: 'hours' | 'minutes'; count: number }

const HOUR = 3600

// Whole hours as hours; the rest, in minutes begun.
const periodOf = (seconds: number): Period =>
  seconds >= HOUR && seconds % HOUR === 0
    ? { unit: 'hours', count: seconds / HOUR }
    : { unit: 'minutes', count: Math.ceil(seconds / 60) }

// The limit that `count` people pass, if any. Passing several, the one that leaves fewest: taking out only what another
// takes would not be enough.
export function invitationExcess(
  count: number,
  limit: (Omit<InvitationLimit, 'people'> & { people: Usage }) | undefined,
): InvitationExcess | null {
  if (!limit) return null
  const { perCompany, perRequest, remaining, windowSeconds, people } = limit
  const room = roomIn(people)
  if (room !== null && count > room && room <= Math.min(remaining, perRequest))
    return { kind: 'people', left: room, over: count - room }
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
