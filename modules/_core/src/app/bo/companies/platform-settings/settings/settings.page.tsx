import { useNavigate, useSearch } from '@tanstack/react-router'
import { Button } from '@workampo/ui/actions'
import { DataList, type ListState, listStateFromSearch, listStateToSearch } from '@workampo/ui/data'
import { Page } from '@workampo/ui/layout'
import { MenuIcon } from '@workampo/ui/overlays'
import { useTranslation } from 'react-i18next'
import {
  type SettingRow,
  useSettings,
} from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'
import { useDocumentTitle } from '../../../../web/_shared/document-title/document-title'
import { useRouteDrawer } from '../../../../web/_shared/drawer/route-drawer/route-drawer'
import { LoadError } from '../../../../web/_shared/load-error'
import { useSettledValue } from '../../../../web/_shared/settled-value.hook'
import { useListLabels } from '../../../../web/_shared/use-list-labels'
import { ChangeDialog } from '../../../_shared/limits/dialogs/change-dialog'
import { RemoveDialog } from '../../../_shared/limits/dialogs/remove-dialog'
import { CreateDrawer } from './create/create-drawer'
import { useSettingsListConfig } from './list/_shared/settings-list-config'
import { SettingRecord } from './record/record'
import { useSettingChanges } from './settings.changes.hook'
import { settingsQuery } from './settings.search'

// Plataforma › Configuración: the figures worKampo changes without a deploy, the general ones and the exceptions. The
// search, the filters, the order, the page and the setting that is open are in the address.
export function SettingsPage() {
  const { t } = useTranslation('backoffice')
  const address: Record<string, unknown> = useSearch({ strict: false })
  const navigate = useNavigate()
  const labels = useListLabels()
  const record = useRouteDrawer('setting')
  const creating = useRouteDrawer('new')
  const changes = useSettingChanges(record)
  const onOpen = (row: SettingRow) => record.open(row.id)
  const own = useSettingsListConfig({
    onOpen,
    onChange: changes.askChange,
    onRemove: changes.askRemoval,
    hrefOf: record.hrefOf,
  })
  const state = listStateFromSearch(own.config, address)
  const q = useSettledValue(state.q)
  const settings = useSettings(settingsQuery({ ...state, q }))
  const config = own.withCompanies(settings.data?.companies)
  const title = t('platform_settings.title')
  useDocumentTitle(title)

  function change(next: ListState) {
    const { page, pageSize, ...rest } = listStateToSearch(config, next)
    void navigate({
      // The app, whose addresses are the typed ones, has no such page.
      to: '/settings' as string,
      search: {
        ...rest,
        // As numbers: the router quotes a text that reads as one.
        ...(page && { page: Number(page) }),
        ...(pageSize && { pageSize: Number(pageSize) }),
        ...(record.value !== undefined && { setting: record.value }),
      },
      replace: true,
      resetScroll: false,
    })
  }

  const loadError = (
    <LoadError
      title={t('platform_settings.load_error')}
      detail={t('platform_settings.load_error_detail')}
      error={settings.error}
      onRetry={() => void settings.refetch()}
    />
  )
  const { asked } = changes
  const over = (
    <>
      {creating.value !== undefined && (
        <CreateDrawer
          onCreated={creating.close}
          // One step, so Back goes to the list and not to the form.
          onSee={(id) =>
            void navigate({
              to: '/settings' as string,
              search: { ...address, new: undefined, setting: id },
              replace: true,
              resetScroll: false,
            })
          }
        />
      )}
      {record.value !== undefined && (
        <SettingRecord
          key={record.value}
          id={record.value}
          row={settings.data?.items.find(({ id }) => id === record.value)}
          onChange={changes.askChange}
          onRemove={changes.askRemoval}
        />
      )}
      {asked?.act === 'change' && (
        <ChangeDialog
          setting={asked.setting}
          onClose={changes.close}
          onDone={(value) => changes.changed(asked.setting, value)}
        />
      )}
      {asked?.act === 'remove' && (
        <RemoveDialog
          setting={asked.setting}
          onClose={changes.close}
          onDone={() => changes.removed(asked.setting)}
        />
      )}
    </>
  )
  const head = {
    title,
    meta: t('platform_settings.subtitle'),
    actions: (
      <Button aria-haspopup="dialog" onClick={() => creating.open('exception')}>
        <MenuIcon name="plus" />
        {t('platform_settings.create.open')}
      </Button>
    ),
  }
  // The record is another request: one opened by its address shows also when the list fails.
  if (!settings.data && settings.isError)
    return (
      <Page {...head}>
        {loadError}
        {over}
      </Page>
    )

  return (
    <Page {...head}>
      {settings.isRefetchError && loadError}
      <DataList
        config={config}
        state={state}
        onStateChange={change}
        data={settings.data}
        busy={settings.isPlaceholderData || q !== state.q}
        labels={labels}
        onRowOpen={onOpen}
        openId={record.value}
      />
      {over}
    </Page>
  )
}
