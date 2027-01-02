import { defineList } from '@workampo/protocol/list-query'
import { coreLimits } from '#module'

// The settings the list shows, in its order: by what they are about, as the code declares them.
export const SETTING_KEYS = Object.keys(coreLimits) as (keyof typeof coreLimits)[]

export type PlatformSettingKey = (typeof SETTING_KEYS)[number]

// For whom a row is: everyone, a company, a person, or a person in one company.
export const SETTING_AUDIENCES = ['all', 'company', 'person', 'member'] as const

export type SettingAudience = (typeof SETTING_AUDIENCES)[number]

export function audienceOf({
  tenantId,
  userId,
}: {
  tenantId: string | null
  userId: string | null
}): SettingAudience {
  if (tenantId !== null) return userId === null ? 'company' : 'member'

  return userId === null ? 'all' : 'person'
}

// Backoffice › Configuración: each general setting, always there, and the exceptions. A company is any id: one without
// exceptions finds nothing.
export const platformSettingsList = defineList({
  sortable: ['name', 'who', 'value', 'changed'],
  defaultSort: 'name',
  search: true,
  filters: {
    key: { options: SETTING_KEYS },
    for: { options: SETTING_AUDIENCES },
    company: {},
  },
})
