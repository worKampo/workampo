import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import type { LimitUse } from '#app/use-cases/companies/backoffice/platform-settings/company-limits/company-limits.hook'
import { useDeclineRequest } from '#app/use-cases/companies/backoffice/platform-settings/decline-request/decline-request.hook'
import type { SettingRow } from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'
import { parseReason } from '#domain/companies/platform-settings/_shared/change-reason'
import { useToast } from '../../../../web/_shared/toast/toast'
import { ReasonField } from '../_shared/reason-field'
import { useSettingNames } from '../_shared/setting-names.hook'
import { AskDialog } from './_shared/ask-dialog'

// «Dejar el límite como está», for who asked for more: the only reason of a limit that whoever asked reads, so it says so.
export function KeepDialog({
  limit,
  request,
  owner,
  onClose,
  onDone,
}: {
  limit: LimitUse
  request: NonNullable<LimitUse['request']>
  owner: Pick<SettingRow, 'company' | 'person'>
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation('backoffice')
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const { whoOf, inline } = useSettingNames()
  const toast = useToast()
  const decline = useDeclineRequest()
  const [draft, setDraft] = useState('')
  const reason = parseReason(draft)

  const confirm = () => {
    if (reason === null) return
    decline.mutate(
      { id: request.id, reason },
      {
        onSuccess: onDone,
        onError: (error) => toast({ tone: 'error', text: te(errorKeyOf(error)) }),
      },
    )
  }

  return (
    <AskDialog
      settingId={limit.id}
      title={t('platform_settings.keep.title')}
      description={t('platform_settings.keep.text', {
        who: whoOf(owner),
        asked: inline(request.asked),
        max: inline(limit.value),
      })}
      confirm={{ label: t('platform_settings.keep.confirm') }}
      ready={reason !== null}
      busy={decline.isPending}
      onConfirm={confirm}
      onClose={onClose}
    >
      <ReasonField
        value={draft}
        readBy={owner.company ? 'company' : 'person'}
        onChange={setDraft}
      />
    </AskDialog>
  )
}
