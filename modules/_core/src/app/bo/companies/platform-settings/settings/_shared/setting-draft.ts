import { isLimitValue } from '#domain/_shared/platform-setting/platform-setting'
import { parseReason } from '#domain/companies/platform-settings/_shared/change-reason'
import type { PlatformSettingKey } from '#domain/companies/platform-settings/platform-settings'
import { coreLimits } from '#module'

// What the person writes of a limit: a figure or none, and why.
export type SettingDraft = { mode: 'figure' | 'none'; figure: string; reason: string }

export const draftOf = (value: number | null): SettingDraft =>
  value === null
    ? { mode: 'none', figure: '', reason: '' }
    : { mode: 'figure', figure: String(value), reason: '' }

export const EMPTY_DRAFT: SettingDraft = { mode: 'figure', figure: '', reason: '' }

// The limit written; undefined when it is not one it may have.
export function valueIn(key: PlatformSettingKey, { mode, figure }: SettingDraft) {
  if (mode === 'none') return null
  const written = figure.trim()
  const value = /^\d{1,9}$/.test(written) ? Number(written) : undefined

  return value !== undefined && isLimitValue(coreLimits[key], value) ? value : undefined
}

// What is sent, as the API takes it; undefined while something is missing or wrong.
export function changeIn(key: PlatformSettingKey, draft: SettingDraft) {
  const value = valueIn(key, draft)
  const reason = parseReason(draft.reason)

  return value === undefined || reason === null ? undefined : { value, reason }
}
