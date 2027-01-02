import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { LimitUse } from '#app/use-cases/companies/backoffice/platform-settings/company-limits/company-limits.hook'
import type { SettingRow } from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'
import { useToast } from '../../../../web/_shared/toast/toast'
import { useSettingNames } from '../_shared/setting-names.hook'

export const changeButtonId = (key: string) => `change-${key}`

// `raise` is a change that opens with the figure they asked for, and `keep` the answer that changes nothing.
type Act = 'change' | 'raise' | 'keep' | 'remove'

// What is asked before changing a limit from a record, and what is said once done.
export function useLimitChanges(owner: Pick<SettingRow, 'company' | 'person'>) {
  const { t } = useTranslation('backoffice')
  const { whoOf, inline } = useSettingNames()
  const toast = useToast()
  const [asked, setAsked] = useState<{ act: Act; limit: LimitUse } | null>(null)
  const [done, setDone] = useState<{ text: string; key: string } | null>(null)
  const who = whoOf(owner)

  // Once the dialog is gone: a toast raised inside it is lost with it. The button that removed the exception is about
  // to go too, so the focus waits in the one beside it.
  useEffect(() => {
    if (done === null) return
    toast({ tone: 'success', text: done.text })
    document.getElementById(changeButtonId(done.key))?.focus()
    setDone(null)
  }, [done, toast])

  return {
    asked,
    ask: (act: Act, limit: LimitUse) => setAsked({ act, limit }),
    close: () => setAsked(null),
    changed({ key }: LimitUse, value: number | null) {
      setAsked(null)
      setDone({ key, text: t('platform_settings.change.done', { who, value: inline(value) }) })
    },
    kept({ key, value }: LimitUse) {
      setAsked(null)
      setDone({ key, text: t('platform_settings.keep.done', { who, max: inline(value) }) })
    },
    removed({ key }: LimitUse) {
      setAsked(null)
      setDone({ key, text: t('platform_settings.remove.done', { who }) })
    },
  }
}
