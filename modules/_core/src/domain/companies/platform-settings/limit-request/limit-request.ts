import { personText } from '#domain/_shared/person-text/person-text'
import type { LimitSetting } from '#domain/_shared/platform-setting/platform-setting'

// What a company or a person asks for when they reach a limit (ADR-0109).

// The limits each may ask to have raised. Saved views are not among them: whoever has too many deletes one.
export const COMPANY_REQUESTS = ['core.max-people', 'core.max-places'] as const
export const PERSON_REQUESTS = ['core.max-owned'] as const

export type CompanyRequestKey = (typeof COMPANY_REQUESTS)[number]
export type PersonRequestKey = (typeof PERSON_REQUESTS)[number]

// What for.
export const PURPOSE_MAX_LENGTH = 500

// How many in total: a whole figure, more than they may have now and no more than the limit can be.
export const isAskable = (
  setting: Pick<LimitSetting, 'max'>,
  { asked, max }: { asked: number; max: number | null },
): boolean => Number.isInteger(asked) && max !== null && asked > max && asked <= setting.max

export type ParsedPurpose = { ok: true; value: string | null } | { ok: false }

// Optional: empty is none.
export function parsePurpose(text: string): ParsedPurpose {
  const value = personText(text)
  if (Array.from(value).length > PURPOSE_MAX_LENGTH) return { ok: false }

  return { ok: true, value: value === '' ? null : value }
}

type Latest = {
  status: 'waiting' | 'granted' | 'declined'
  had: number
  // None once the limit changed, though it came back to the same figure.
  answer: string | null
}

// What the last request says to whoever reaches the limit. An answer only counts while the limit is still the one it
// was about: once it changed, it is asked from the start.
export function standingOf({ status, had, answer }: Latest, max: number | null) {
  if (status === 'waiting') return 'waiting'

  return status === 'declined' && answer !== null && had === max ? 'declined' : null
}
