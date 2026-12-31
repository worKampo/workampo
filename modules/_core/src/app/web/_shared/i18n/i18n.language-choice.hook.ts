import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import type { Language } from '@workampo/i18n'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useApiClient } from '#app/use-cases/_shared/api-client-context'
import { meQueryOptions, useMe } from '#app/use-cases/access/me.hook'
import { useUpdateMe } from '#app/use-cases/access/session/update-me/update-me.hook'
import { useToast } from '../toast/toast'
import { loadLanguage } from './i18n'
import { forgetPageLanguage } from './i18n.page-language'

// The user menu and Mi cuenta. With a session the choice goes only to the account, never to the cookie. All or nothing: the
// texts load and the account saves before the app switches; a failure goes back to the previous option.
export function useLanguageChoice() {
  const { t, i18n } = useTranslation('common')
  const { data: me } = useMe()
  const updateMe = useUpdateMe()
  const queryClient = useQueryClient()
  const router = useRouter()
  const toast = useToast()
  const meKey = meQueryOptions(useApiClient()).queryKey
  const [pending, setPending] = useState<Language>()

  // The toast's «Reintentar» keeps an old `choose` whose `pending` is stale: the lock must be a ref.
  const saving = useRef(false)

  const choose = async (language: Language) => {
    // Against the account, not the screen: a language shown by the company's default is saved too.
    if (language === me?.language || saving.current) return
    saving.current = true
    setPending(language)
    try {
      await loadLanguage(language)
      await updateMe.mutateAsync({ language })
      // The account says its own from now on: signing out goes to the sign-in with no guard in between.
      forgetPageLanguage(router.options.context.browser.storage)
      // A sign-out or another account while saving: the page is no longer that account's.
      if (queryClient.getQueryData(meKey)?.id === me?.id) await i18n.changeLanguage(language)
    } catch {
      toast({
        tone: 'error',
        text: t('language.failed'),
        action: { label: t('language.retry'), onAction: () => void choose(language) },
      })
    }
    saving.current = false
    setPending(undefined)
  }

  return { pending, choose }
}
