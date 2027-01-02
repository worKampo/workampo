import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { SettingRow } from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'
import type { PlatformSettingKey } from '#domain/companies/platform-settings/platform-settings-list'

type Whom = Pick<SettingRow, 'company' | 'person'>

export const personName = ({ name, email }: NonNullable<SettingRow['person']>) => name || email

// How the page names a setting, for whom it is and its figure, in the person's language.
export function useSettingNames() {
  const { t, i18n } = useTranslation(['backoffice', 'limits'])

  return useMemo(() => {
    const number = new Intl.NumberFormat(i18n.language, { useGrouping: true })
    const nameOf = (key: PlatformSettingKey) => t(`limits:${key}.name`)
    const whoOf = ({ company, person }: Whom) => {
      if (person && company)
        return t('platform_settings.person_in', {
          person: personName(person),
          company: company.name,
        })
      if (person) return personName(person)

      return company?.name ?? t('platform_settings.everyone')
    }

    return {
      nameOf,
      doesOf: (key: PlatformSettingKey) => t(`limits:${key}.does`),
      whoOf,
      // «Personas por empresa, Northwind»: for a button that only shows an icon.
      fullName: (setting: Whom & Pick<SettingRow, 'key'>) =>
        `${nameOf(setting.key)}, ${whoOf(setting)}`,
      // Alone in its place, and inside a phrase.
      figure: (value: number | null) =>
        value === null ? t('platform_settings.no_limit') : number.format(value),
      inline: (value: number | null) =>
        value === null ? t('platform_settings.no_limit_inline') : number.format(value),
    }
  }, [t, i18n.language])
}
