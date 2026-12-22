import type { COMPANIES_ERROR_CODES } from '../../errors'

// The state of a person's membership of a company (ADR-0072). Only an active one lets them do anything; a
// removed person has no membership left (#74, decision 4).
export type MembershipStatus = 'active' | 'suspended' | 'leaving'

type RejoinRefusal = Extract<
  (typeof COMPANIES_ERROR_CODES)[number],
  'companies.member_leaving' | 'companies.already_member'
>

export type RejoinVerdict = { ok: true } | { ok: false; code: RejoinRefusal }

// Whether a person may be invited into a company again, from the membership they hold there, if any: not while
// their removal is being finished, and not while they are still a member.
export function rejoinCheck(existing: MembershipStatus | undefined): RejoinVerdict {
  if (existing === undefined) return { ok: true }
  if (existing === 'leaving') return { ok: false, code: 'companies.member_leaving' }
  return { ok: false, code: 'companies.already_member' }
}
