import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isStaleVersion } from '#app/use-cases/_shared/edit-version/edit-version'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import type { SettingRow } from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'
import { useSettingRecord } from '#app/use-cases/companies/backoffice/platform-settings/setting-record/setting-record.hook'
import { useToast } from '../../../../../../web/_shared/toast/toast'
import { useSettingNames } from '../../_shared/setting-names.hook'

// The setting as the person has seen it, which is what their change is made on. When somebody else changed it
// meanwhile, `refused` says to which figure, and from then on that is the one seen: confirming again is on purpose.
export function useSeenSetting(setting: SettingRow) {
  const { t } = useTranslation('backoffice')
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const { inline } = useSettingNames()
  const toast = useToast()
  const record = useSettingRecord(setting.id)
  const [seen, setSeen] = useState(setting)

  async function refused(error: unknown) {
    const now = isStaleVersion(error) ? (await record.refetch()).data : undefined
    if (!now || now.version === seen.version) {
      toast({ tone: 'error', text: te(errorKeyOf(error)) })
      return
    }
    setSeen(now)
    toast({
      tone: 'error',
      text: t('platform_settings.form.changed_meanwhile', { value: inline(now.value) }),
    })
  }

  return { seen, general: record.data?.general, refused }
}
