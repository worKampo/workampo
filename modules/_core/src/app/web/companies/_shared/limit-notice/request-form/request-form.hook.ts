import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '#app/use-cases/_shared/api-error/api-error'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { isAskable } from '#domain/companies/platform-settings/limit-request/limit-request'
import { coreLimits } from '#module'
import { useToast } from '../../../../_shared/toast/toast'
import type { Ask, LimitOf } from '../limit-notice/limit-notice.types'

const SETTING_OF = {
  people: coreLimits['core.max-people'],
  places: coreLimits['core.max-places'],
  companies: coreLimits['core.max-owned'],
}

const codeOf = (error: unknown) => (error instanceof ApiError ? error.code : null)

// What is written to ask for more. One Idempotency-Key per attempt: a retry of the same sends the same key, so a lost
// answer never asks twice.
export function useRequestForm({
  of,
  max,
  ask,
  onClose,
}: {
  of: LimitOf
  max: number
  ask: Ask
  onClose: () => void
}) {
  const { t } = useTranslation(['asking', 'companies', 'access', 'api', 'common'])
  const toast = useToast()
  const [total, setTotal] = useState('')
  const [purpose, setPurpose] = useState('')
  const attempt = useRef<{ signature: string; key: string } | null>(null)
  const setting = SETTING_OF[of]
  const written = total.trim()
  const figure = /^\d+$/.test(written) ? Number(written) : Number.NaN
  const isReady = isAskable(setting, { asked: figure, max })

  function fail(error: unknown) {
    const code = codeOf(error)
    // Somebody asked first: the notice says who.
    if (code === 'companies.already_requested') onClose()
    toast({
      tone: 'error',
      text: code === 'companies.invalid_request' ? t('limit_notice.changed') : t(errorKeyOf(error)),
    })
  }

  async function submit() {
    if (ask.isPending || !isReady) return
    const signature = JSON.stringify([figure, purpose])
    if (attempt.current?.signature !== signature)
      attempt.current = { signature, key: crypto.randomUUID() }
    await ask
      .mutateAsync({ asked: figure, purpose, idempotencyKey: attempt.current.key })
      .then(() => {
        toast({ tone: 'success', text: t('limit_notice.sent') })
        onClose()
      }, fail)
  }

  return {
    total,
    setTotal,
    purpose,
    setPurpose,
    isReady,
    // Less than what there is now is said by the help, so nothing is wrong while the figure is being written.
    isWrong: written !== '' && !(figure <= setting.max),
    most: setting.max,
    submit,
  }
}
