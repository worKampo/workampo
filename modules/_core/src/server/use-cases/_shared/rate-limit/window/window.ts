// The areas of a company's data whose changes are limited: a new one adds its name here.
// `view_choices` is apart from `views`: changing view all day never stops anybody from saving one, nor do the
// `invitation_refusals` stop them from renewing one of the `invitations`, nor any of the two from cancelling one,
// nor any of them the people invited from accepting theirs.
export type CompanyChangeArea =
  | 'units'
  | 'accesses'
  | 'removals'
  | 'views'
  | 'view_choices'
  | 'invitations'
  | 'invitation_refusals'
  | 'invitation_cancels'
  | 'invitation_accepts'
  | 'settings'
  | 'requests'
export type RateLimitPurpose =
  'code_request' | 'code_attempt' | 'company_create' | `${CompanyChangeArea}_change`
export type RateLimitSubjectKind = 'email' | 'ip' | 'user' | 'company'

export function windowStart(now: Date, windowSeconds: number): Date {
  const windowMs = windowSeconds * 1000

  return new Date(Math.floor(now.getTime() / windowMs) * windowMs)
}

export function windowEnd(start: Date, windowSeconds: number): Date {
  return new Date(start.getTime() + windowSeconds * 1000)
}

export function rateLimitKey({
  purpose,
  subjectKind,
  subjectHash,
}: {
  purpose: RateLimitPurpose
  subjectKind: RateLimitSubjectKind
  subjectHash: string
}): string {
  return `${purpose}:${subjectKind}:${subjectHash}`
}

// `count` already includes the request being decided.
export function isOverLimit(count: number, threshold: number): boolean {
  return count > threshold
}
