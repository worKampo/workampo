import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '#app/use-cases/_shared/api-error/api-error'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import type { SettingRow } from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'
import { useRemoveException } from '#app/use-cases/companies/backoffice/platform-settings/remove-exception/remove-exception.hook'
import { useSettingRecord } from '#app/use-cases/companies/backoffice/platform-settings/setting-record/setting-record.hook'
import { parseReason } from '#domain/companies/platform-settings/_shared/change-reason'
import { useToast } from '../../../../../web/_shared/toast/toast'
import { ReasonField } from '../_shared/reason-field'
import { useSettingNames } from '../_shared/setting-names.hook'
import { AskDialog } from './_shared/ask-dialog'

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
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const { nameOf, whoOf, inline } = useSettingNames()
  const toast = useToast()
  const record = useSettingRecord(setting.id)
  const remove = useRemoveException()
  const [draft, setDraft] = useState('')
  const { id, key, value } = setting
  const reason = parseReason(draft)
  const texts = { name: nameOf(key), from: inline(value) }

  const confirm = () => {
    if (reason === null) return
    remove.mutate(
      { id, reason },
      {
        onSuccess: onDone,
        onError: (error) => {
          // Somebody else removed it meanwhile: what was asked is done.
          if (error instanceof ApiError && error.status === 404) return onDone()
          toast({ tone: 'error', text: te(errorKeyOf(error)) })
        },
      },
    )
  }

  return (
    <AskDialog
      settingId={id}
      title={t('platform_settings.remove.title', { who: whoOf(setting) })}
      description={
        record.data
          ? t('platform_settings.remove.text', { ...texts, to: inline(record.data.general) })
          : t('platform_settings.remove.text_short', texts)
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
