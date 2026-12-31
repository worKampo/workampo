import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import type { Language } from '@workampo/i18n'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useApiClient } from '#app/use-cases/_shared/api-client-context'
import { CHOSEN_LANGUAGE_QUERY_KEY } from '#app/use-cases/access/_api/query-keys'
import { meQueryOptions } from '#app/use-cases/access/me.hook'
import { useUpdateMe } from '#app/use-cases/access/session/update-me/update-me.hook'
import { useToast } from '../toast/toast'
import { loadLanguage } from './i18n'
import { forgetPageLanguage } from './i18n.page-language'

// The user menu and Mi cuenta. With a session the choice goes only to the account, never to the cookie. All or nothing: the
// texts load and the account saves before the app switches; a failure goes back to the previous option.
// The choice being saved is shared by both, and one save at a time follows it until it is the last one chosen.
export function useLanguageChoice() {
  const { i18n } = useTranslation('common')
  const updateMe = useUpdateMe()
  const queryClient = useQueryClient()
  const router = useRouter()
  const toast = useToast()
  const meKey = meQueryOptions(useApiClient()).queryKey
  const { data: pending } = useQuery<Language | null>({
    queryKey: CHOSEN_LANGUAGE_QUERY_KEY,
    queryFn: skipToken,
  })

  // After a failed save the server may have another language than the account kept here: the next one is always sent.
  const isAccountUnsure = useRef(false)

  // Read when needed, not from the render: the toast's «Reintentar» keeps an old `choose`.
  const account = () => queryClient.getQueryData(meKey)
  const chosen = () => queryClient.getQueryData<Language | null>(CHOSEN_LANGUAGE_QUERY_KEY)
  const setChosen = (language: Language | null) =>
    queryClient.setQueryData(CHOSEN_LANGUAGE_QUERY_KEY, language)

  const save = async (language: Language) => {
    try {
      await loadLanguage(language)
      // Another one chosen while the texts loaded: this one is never sent.
      if (chosen() !== language) return false
      if (isAccountUnsure.current || language !== account()?.language) {
        // Until it answers: a save whose answer is lost may have been done.
        isAccountUnsure.current = true
        await updateMe.mutateAsync({ language })
        isAccountUnsure.current = false
      }
      // The account says its own from now on: signing out goes to the sign-in with no guard in between.
      forgetPageLanguage(router.options.context.browser.storage)
      return true
    } catch {
      return false
    }
  }

  const choose = async (language: Language) => {
    const id = account()?.id
    const isSaving = Boolean(chosen())
    // Against the account, not the screen: a language shown by the company's default is saved too.
    if (!id || (!isSaving && language === account()?.language)) return
    setChosen(language)
    if (isSaving) return

    // A sign-out or another account while saving: the page is no longer that account's.
    const isSameAccount = () => account()?.id === id
    for (let next = chosen(); next && isSameAccount(); next = chosen()) {
      const isSaved = await save(next)
      if (!isSameAccount()) return
      if (chosen() !== next) continue
      // When the last one fails, one chosen before it may be saved.
      const shown = isSaved ? next : account()?.language
      if (shown && shown !== i18n.language) await i18n.changeLanguage(shown)
      if (!isSameAccount()) return
      if (chosen() !== next) continue
      setChosen(null)
      if (!isSaved) {
        toast({
          tone: 'error',
          text: i18n.t('language.failed', { ns: 'common' }),
          action: {
            label: i18n.t('language.retry', { ns: 'common' }),
            // An old notice does not replace what is being saved now.
            onAction: () => {
              if (!chosen()) void choose(next)
            },
          },
        })
      }
    }
  }

  return { pending: pending ?? undefined, choose }
}
