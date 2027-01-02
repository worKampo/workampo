import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '#app/use-cases/_shared/api-error/api-error'
import type { SettingRow } from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'
import { useRemoveException } from '#app/use-cases/companies/backoffice/platform-settings/remove-exception/remove-exception.hook'
import { parseReason } from '#domain/companies/platform-settings/_shared/change-reason'
import { ReasonField } from '../_shared/reason-field'
import { useSettingNames } from '../_shared/setting-names.hook'
import { AskDialog } from './_shared/ask-dialog'
import { useSeenSetting } from './_shared/seen-setting.hook'

// «Quitar la excepción de X»: why, and which figure is left. Refused, it stays open to try again.
export function RemoveDialog({
  setting,
  onClose,
  onDone,
}: {
  setting: SettingRow
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation('backoffice')
  const { nameOf, whoOf, inline } = useSettingNames()
  const { seen, general, refused } = useSeenSetting(setting)
  const remove = useRemoveException()
  const [draft, setDraft] = useState('')
  const { id, key } = setting
  const reason = parseReason(draft)
  const texts = { name: nameOf(key), from: inline(seen.value) }

  const confirm = () => {
    if (reason === null) return
    remove.mutate(
      { id, input: { reason, version: seen.version } },
      {
        onSuccess: onDone,
        onError: (error) => {
          // Somebody else removed it meanwhile: what was asked is done.
          if (error instanceof ApiError && error.status === 404) return onDone()
          void refused(error)
        },
      },
    )
  }

  return (
    <AskDialog
      settingId={id}
      title={t('platform_settings.remove.title', { who: whoOf(setting) })}
      description={
        general === undefined
          ? t('platform_settings.remove.text_short', texts)
          : t('platform_settings.remove.text', { ...texts, to: inline(general) })
      }
      confirm={{ label: t('platform_settings.remove.confirm'), danger: true }}
      ready={reason !== null}
      busy={remove.isPending}
      onConfirm={confirm}
      onClose={onClose}
    >
      <ReasonField value={draft} onChange={setDraft} />
    </AskDialog>
  )
}
