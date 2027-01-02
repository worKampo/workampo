import { Text } from '@workampo/ui/content'
import type { ListConfig } from '@workampo/ui/data'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type {
  SettingRow,
  SettingsPage,
} from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'
import { platformSettingsList } from '#domain/companies/platform-settings/platform-settings'
import { NameLink } from '../../../../../../web/_shared/layout/_shared/name-link'
import { HighlightedText } from '../../../../../../web/_shared/layout/highlight/highlight.text'
import { useSettingNames } from '../../../../../_shared/limits/_shared/setting-names.hook'
import { SETTING_VIEWS } from '../../settings.search'
import { LastChangeCell } from './last-change-cell'
import { SettingCard } from './setting-card'
import { SettingMenu } from './setting-menu'
import { settingsFilters } from './settings-filters'
import { WhoCell } from './who-cell'

type Acts = Record<'onOpen' | 'onChange' | 'onRemove', (row: SettingRow) => void>

// The table of the settings. `withCompanies` is the same one with the companies that can be filtered by, which come with
// the list.
export function useSettingsListConfig({
  hrefOf,
  ...acts
}: Acts & {
  // The address of the record of a setting, by its id.
  hrefOf: (id: string) => string
}) {
  const { t } = useTranslation(['backoffice', 'limits'])
  const { nameOf, fullName, figure } = useSettingNames()
  // New functions on each draw, so they are read when something is pressed.
  const latest = useRef(acts)
  useEffect(() => {
    latest.current = acts
  })

  const config = useMemo((): ListConfig<SettingRow> => {
    const link = (row: SettingRow) => ({
      href: hrefOf(row.id),
      onOpen: () => latest.current.onOpen(row),
    })

    return {
      spec: platformSettingsList,
      noun: {
        one: t('platform_settings.list.noun_singular'),
        many: t('platform_settings.list.noun_plural'),
        none: t('platform_settings.list.noun_none'),
        all: t('platform_settings.list.all'),
      },
      rowId: (row) => row.id,
      rowName: fullName,
      columns: [
        {
          id: 'name',
          label: t('platform_settings.list.setting'),
          width: 240,
          locked: true,
          sort: 'text',
          cell: (row, query) => (
            <NameLink {...link(row)} weight="medium">
              <HighlightedText text={nameOf(row.key)} query={query} />
            </NameLink>
          ),
        },
        {
          id: 'who',
          label: t('platform_settings.list.for'),
          width: 260,
          sort: 'text',
          cell: (row, query) => <WhoCell row={row} query={query} />,
        },
        {
          id: 'value',
          label: t('platform_settings.list.value'),
          width: 120,
          sort: 'number',
          cell: (row) => (
            <Text as="div" weight="medium" align="end">
              {figure(row.value)}
            </Text>
          ),
        },
        {
          id: 'changed',
          label: t('platform_settings.list.changed'),
          width: 320,
          sort: 'date',
          cell: (row) => <LastChangeCell row={row} />,
        },
      ],
      actions: {
        label: t('platform_settings.list.actions'),
        cell: (row) => (
          <SettingMenu
            row={row}
            onChange={(setting) => latest.current.onChange(setting)}
            onRemove={(setting) => latest.current.onRemove(setting)}
          />
        ),
      },
      card: (row) => <SettingCard row={row} {...link(row)} />,
      search: {
        label: t('platform_settings.list.search'),
        placeholder: t('platform_settings.list.search_placeholder'),
      },
      filters: settingsFilters(t, []),
      views: (['all', 'general', 'exceptions'] as const).map((id) => ({
        id,
        label: t(`platform_settings.list.${id}`),
        set: SETTING_VIEWS[id],
      })),
      startView: 'all',
      // No view of one's own here, nor anything to export.
      menu: ['columns', 'sort', 'reset'],
      export: 'off',
      emptyText: t('platform_settings.list.empty_text'),
    }
  }, [t, hrefOf, nameOf, fullName, figure])

  const withCompanies = useCallback(
    (companies: SettingsPage['companies'] | undefined): ListConfig<SettingRow> => ({
      ...config,
      filters: settingsFilters(t, companies ?? []),
    }),
    [config, t],
  )

  return { config, withCompanies }
}
