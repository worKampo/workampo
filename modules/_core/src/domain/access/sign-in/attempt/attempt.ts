import { CODE_TTL_MINUTES } from '../sign-in-code/sign-in-code'

// The person, 2027-01-01 (#849).
const ATTEMPT_KEPT_DAYS = 30

const MINUTE_MS = 60 * 1000
const DAY_MS = 24 * 60 * MINUTE_MS

export type AttemptMethod = 'code' | 'google'
// What is stored. That a code expired is not: its date says it.
export type AttemptStatus = 'pending' | 'failed' | 'entered'
export type AttemptResult = AttemptStatus | 'expired'

/** A code asked for at this moment or before no longer opens anything. */
export const codesExpiredAt = (now: Date): Date =>
  new Date(now.getTime() - CODE_TTL_MINUTES * MINUTE_MS)

/** An attempt from before this moment is deleted. */
export const attemptsKeptSince = (now: Date): Date =>
  new Date(now.getTime() - ATTEMPT_KEPT_DAYS * DAY_MS)

// How an attempt ended. A wrong code stays failed when its time passes: it says more than that it expired.
export function attemptResult(
  { status, createdAt }: { status: AttemptStatus; createdAt: string },
  now: Date,
): AttemptResult {
  if (status === 'pending' && Date.parse(createdAt) <= codesExpiredAt(now).getTime())
    return 'expired'

  return status
}
