import {
  audienceOf,
  type PlatformSettingKey,
  SETTING_KEYS,
} from '#domain/companies/platform-settings/platform-settings'
import { coreLimits } from '#module'
import type { settingsListRepo } from '../../../_repo/platform-settings/settings-list.d1.repo'

// The settings of the list, as its repo asks for them.
export const DECLARED = SETTING_KEYS.map((key) => ({ key, start: coreLimits[key].start }))

export type SettingRead = NonNullable<
  Awaited<ReturnType<ReturnType<typeof settingsListRepo>['find']>>
>

// A figure as the backoffice gets it: null is no limit.
export const figureOf = (value: string | null) => (value === null ? null : Number(value))

// A setting for whom it is, with its last change: null while nobody changed it.
export function settingView(row: SettingRead) {
  const { id, tenantId, userId, changedAt } = row

  return {
    id,
    key: row.key as PlatformSettingKey,
    for: audienceOf({ tenantId, userId }),
    company: tenantId === null ? null : { id: tenantId, name: row.companyName ?? '' },
    person:
      userId === null ? null : { id: userId, name: row.personName, email: row.personEmail ?? '' },
    value: figureOf(row.value),
    version: row.version,
    lastChange:
      changedAt === null ? null : { at: changedAt, by: row.changedBy, reason: row.reason },
  }
}
