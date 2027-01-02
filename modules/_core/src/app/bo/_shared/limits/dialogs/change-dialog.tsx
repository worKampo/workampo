import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useChangeSetting } from '#app/use-cases/companies/backoffice/platform-settings/change-setting/change-setting.hook'
import type { SettingRow } from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'
import { coreLimits } from '#module'
import { LimitFields } from '../_shared/limit-fields'
import { changeIn, draftOf } from '../_shared/setting-draft'
import { useSettingNames } from '../_shared/setting-names.hook'
import { AskDialog } from './_shared/ask-dialog'
import { useSeenSetting } from './_shared/seen-setting.hook'

// «Cambiar el límite…», for everyone or of an exception: the figure and why. Refused, it stays open to try again.
// `figure`: the one it opens with, when they asked for it.
export function ChangeDialog({
  setting,
  figure,
  onClose,
  onDone,
}: {
  setting: SettingRow
  figure?: number | undefined
  onClose: () => void
  onDone: (value: number | null) => void
}) {
  const { t } = useTranslation('backoffice')
  const { nameOf, whoOf, inline } = useSettingNames()
  const { seen, general, refused } = useSeenSetting(setting)
  const change = useChangeSetting()
  const [draft, setDraft] = useState(() => draftOf(figure ?? setting.value))
  const { id, key } = setting
  const name = nameOf(key)
  const isGeneral = setting.for === 'all'
  const sent = changeIn(key, draft)

  // What it is measured against: the first figure, or the general one, which comes with the record.
  function help() {
    if (isGeneral)
      return t('platform_settings.form.start_is', { value: inline(coreLimits[key].start) })

    return general === undefined
      ? undefined
      : t('platform_settings.form.general_is', { value: inline(general) })
  }

  const confirm = () => {
    if (!sent) return
    change.mutate(
      { id, input: { ...sent, version: seen.version } },
      { onSuccess: () => onDone(sent.value), onError: (error) => void refused(error) },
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
      ready={sent !== undefined && sent.value !== seen.value}
      busy={change.isPending}
      onConfirm={confirm}
      onClose={onClose}
    >
      <LimitFields settingKey={key} draft={draft} help={help()} onChange={setDraft} />
    </AskDialog>
  )
}
