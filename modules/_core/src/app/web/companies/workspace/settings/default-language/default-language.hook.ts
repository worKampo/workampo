import type { Language } from '@workampo/i18n'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMe } from '#app/use-cases/access/me.hook'
import { useUpdateCompany } from '#app/use-cases/companies/settings/update-company/update-company.hook'
import { switchLanguage } from '../../../../_shared/i18n/i18n'
import { useToast } from '../../../../_shared/toast/toast'

// Saves the choice at once. Until it is saved the previous one stays marked, so a failure has nothing to put back.
export function useDefaultLanguage(slug: string) {
  const { i18n } = useTranslation()
  const toast = useToast()
  const update = useUpdateCompany(slug)
  const mine = useMe().data?.language
  const [busy, setBusy] = useState<Language>()
  const latest = useRef(0)

  // Of several quick choices only the last one is told: the others were saved before it, in order.
  const choose = async (language: Language) => {
    const change = ++latest.current
    setBusy(language)
    try {
      await update.mutateAsync({ defaultLanguage: language })
      if (change !== latest.current) return
      // Whoever has chosen none in their account uses the company's (null: a me without it is not known). Texts that
      // do not load leave the page as it is until the next load.
      if (mine === null) await switchLanguage(language).catch(() => {})
      toast({ tone: 'success', text: i18n.t('language.saved', { ns: 'settings' }) })
    } catch {
      if (change !== latest.current) return
      toast({
        tone: 'error',
        text: i18n.t('language.failed', { ns: 'settings' }),
        action: {
          label: i18n.t('language.retry', { ns: 'common' }),
          onAction: () => void choose(language),
        },
      })
    }
    setBusy(undefined)
  }

  return { busy, choose }
}
