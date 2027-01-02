import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { SettingRow } from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'
import type { useRouteDrawer } from '../../../../web/_shared/drawer/route-drawer/route-drawer'
import { pageTitle } from '../../../../web/_shared/page-title-focus/page-title-focus'
import { nameBesideRow } from '../../../../web/_shared/row-focus'
import { useToast } from '../../../../web/_shared/toast/toast'
import { useSettingNames } from '../../../_shared/limits/_shared/setting-names.hook'

type Done = { text: string; removed?: { id: string; beside: HTMLElement | null } }

// What the page asks before changing a setting, from its row or its record, and what it says once done.
export function useSettingChanges(record: ReturnType<typeof useRouteDrawer>) {
  const { t } = useTranslation('backoffice')
  const { whoOf, inline } = useSettingNames()
  const toast = useToast()
  const [asked, setAsked] = useState<{ act: 'change' | 'remove'; setting: SettingRow } | null>(null)
  const [done, setDone] = useState<Done | null>(null)

  // Once the dialog, and the record of what was removed, are gone: a toast raised inside them is lost with them.
  useEffect(() => {
    if (done === null || (done.removed && record.value === done.removed.id)) return
    toast({ tone: 'success', text: done.text })
    if (done.removed && record.value === undefined) {
      const { beside } = done.removed
      const place = beside?.isConnected ? beside : pageTitle()
      place?.focus()
    }
    setDone(null)
  }, [done, record.value, toast])

  return {
    asked,
    askChange: (setting: SettingRow) => setAsked({ act: 'change', setting }),
    askRemoval: (setting: SettingRow) => setAsked({ act: 'remove', setting }),
    close: () => setAsked(null),
    changed(setting: SettingRow, value: number | null) {
      const who = setting.for === 'all' ? t('platform_settings.general_limit') : whoOf(setting)
      setAsked(null)
      setDone({ text: t('platform_settings.change.done', { who, value: inline(value) }) })
    },
    removed(setting: SettingRow) {
      const { id } = setting
      setAsked(null)
      setDone({
        text: t('platform_settings.remove.done', { who: whoOf(setting) }),
        removed: { id, beside: nameBesideRow(id) },
      })
      if (record.value === id) record.close()
    },
  }
}
