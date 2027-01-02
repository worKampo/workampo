import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { useChangeSetting } from '#app/use-cases/companies/backoffice/platform-settings/change-setting/change-setting.hook'
import type { SettingRow } from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'
import { useSettingRecord } from '#app/use-cases/companies/backoffice/platform-settings/setting-record/setting-record.hook'
import { coreLimits } from '#module'
import { useToast } from '../../../../../web/_shared/toast/toast'
import { LimitFields } from '../_shared/limit-fields'
import { changeIn, draftOf } from '../_shared/setting-draft'
import { useSettingNames } from '../_shared/setting-names.hook'
import { AskDialog } from './_shared/ask-dialog'

// «Cambiar el límite…», for everyone or of an exception: the figure and why. Refused, it stays open to try again.
export function ChangeDialog({
  setting,
  onClose,
  onDone,
}: {
  setting: SettingRow
  onClose: () => void
  onDone: (value: number | null) => void
}) {
  const { t } = useTranslation('backoffice')
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const { nameOf, whoOf, inline } = useSettingNames()
  const toast = useToast()
  const record = useSettingRecord(setting.id)
  const change = useChangeSetting()
  const [draft, setDraft] = useState(() => draftOf(setting.value))
  const { id, key } = setting
  const name = nameOf(key)
  const isGeneral = setting.for === 'all'
  const sent = changeIn(key, draft)

  // What it is measured against: the first figure, or the general one, which comes with the record.
  function help() {
    if (isGeneral)
      return t('platform_settings.form.start_is', { value: inline(coreLimits[key].start) })

    return (
      record.data && t('platform_settings.form.general_is', { value: inline(record.data.general) })
    )
  }

  const confirm = () => {
    if (!sent) return
    change.mutate(
      { id, input: sent },
      {
        onSuccess: () => onDone(sent.value),
        onError: (error) => toast({ tone: 'error', text: te(errorKeyOf(error)) }),
      },
    )
  }

  return (
    <AskDialog
      settingId={id}
      title={
        isGeneral
          ? t('platform_settings.change.title_general')
          : t('platform_settings.change.title', { who: whoOf(setting) })
      }
      description={t(`platform_settings.change.${isGeneral ? 'text_general' : 'text'}`, { name })}
      confirm={{ label: t('platform_settings.change.save') }}
      ready={sent !== undefined && sent.value !== setting.value}
      busy={change.isPending}
      onConfirm={confirm}
      onClose={onClose}
    >
      <LimitFields settingKey={key} draft={draft} help={help()} onChange={setDraft} />
    </AskDialog>
  )
}
