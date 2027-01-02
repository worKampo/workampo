import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import type { LimitUse } from '#app/use-cases/companies/backoffice/platform-settings/company-limits/company-limits.hook'
import { useCreateException } from '#app/use-cases/companies/backoffice/platform-settings/create-exception/create-exception.hook'
import type { SettingRow } from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'
import { useToast } from '../../../../web/_shared/toast/toast'
import { LimitFields } from '../_shared/limit-fields'
import { changeIn, draftOf } from '../_shared/setting-draft'
import { useSettingNames } from '../_shared/setting-names.hook'
import { AskDialog } from './_shared/ask-dialog'

// «Cambiar el límite de X» from the record of who still has the general one: it is their exception that is created, and
// the general one stays. One Idempotency-Key per attempt: a retry of the same one cannot create two.
// `figure`: the one it opens with, when they asked for it.
export function ExceptionDialog({
  limit,
  owner,
  figure,
  onClose,
  onDone,
}: {
  limit: LimitUse
  owner: Pick<SettingRow, 'company' | 'person'>
  figure?: number | undefined
  onClose: () => void
  onDone: (value: number | null) => void
}) {
  const { t } = useTranslation('backoffice')
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const { nameOf, whoOf, inline } = useSettingNames()
  const toast = useToast()
  const create = useCreateException()
  const attempt = useRef<{ signature: string; key: string } | null>(null)
  const [draft, setDraft] = useState(() => draftOf(figure ?? limit.value))
  const { id, key, general } = limit
  const sent = changeIn(key, draft)

  const confirm = () => {
    if (!sent) return
    const input = {
      key,
      companyId: owner.company?.id ?? null,
      personId: owner.person?.id ?? null,
      ...sent,
    }
    const signature = JSON.stringify(input)
    if (attempt.current?.signature !== signature)
      attempt.current = { signature, key: crypto.randomUUID() }
    create.mutate(
      { input, idempotencyKey: attempt.current.key },
      {
        onSuccess: () => onDone(sent.value),
        onError: (error) => toast({ tone: 'error', text: te(errorKeyOf(error)) }),
      },
    )
  }

  return (
    <AskDialog
      settingId={id}
      title={t('platform_settings.change.title', { who: whoOf(owner) })}
      description={t('platform_settings.change.text', { name: nameOf(key) })}
      confirm={{ label: t('platform_settings.change.save') }}
      ready={sent !== undefined && sent.value !== general}
      busy={create.isPending}
      onConfirm={confirm}
      onClose={onClose}
    >
      <LimitFields
        settingKey={key}
        draft={draft}
        help={t('platform_settings.form.general_is', { value: inline(general) })}
        onChange={setDraft}
      />
    </AskDialog>
  )
}
