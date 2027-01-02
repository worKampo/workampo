import { Avatar } from '@workampo/ui/content'
import type { ListFilterGroup } from '@workampo/ui/data'
import type { TFunction } from 'i18next'
import type {
  SettingRow,
  SettingsPage,
} from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'
import {
  SETTING_AUDIENCES,
  SETTING_KEYS,
} from '#domain/companies/platform-settings/platform-settings-list'

// What it is, for whom, and the company, of those with an exception, which come with the list. One that an address
// brings and has none is kept, to be removed.
export const settingsFilters = (
  t: TFunction<['backoffice', 'limits']>,
  companies: SettingsPage['companies'],
): ListFilterGroup<SettingRow>[] => [
  {
    id: 'key',
    label: t('platform_settings.list.setting'),
    options: SETTING_KEYS.map((key) => ({ value: key, label: t(`limits:${key}.name`) })),
  },
  {
    id: 'for',
    label: t('platform_settings.list.for'),
    options: SETTING_AUDIENCES.map((value) => ({
      value,
      label: t(`platform_settings.audiences.${value}`),
    })),
  },
  {
    id: 'company',
    label: t('users.filters.company'),
    all: t('users.filters.any_company'),
    search: t('users.filters.search_company'),
    options: companies.map(({ id, name }) => ({
      value: id,
      label: name,
      avatar: <Avatar kind="company" name={name} size="sm" />,
    })),
    nameOf: () => t('users.filters.other_company'),
  },
]
