import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import type { Language } from '@workampo/i18n'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useApiClient } from '#app/use-cases/_shared/api-client-context'
import { EditConflict } from '#app/use-cases/_shared/edit-version/edit-version'
import { meQueryOptions } from '#app/use-cases/access/me.hook'
import { openedLanguageQueryKey } from '#app/use-cases/companies/_api/query-keys'
import { useUpdateCompany } from '#app/use-cases/companies/settings/update-company/update-company.hook'
import { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { loadLanguage } from '../../../../_shared/i18n/i18n'
import { useToast } from '../../../../_shared/toast/toast'

// Saves the choice at once. Until it is saved the previous one stays marked, so a failure has nothing to put back.
// `isTheirs`: someone else had chosen another one meanwhile, which is now the marked one; until the next choice.
export function useDefaultLanguage(slug: string) {
  const { i18n } = useTranslation()
  const toast = useToast()
  const update = useUpdateCompany(slug)
  const showSaved = useShowSaved(slug)
  const [busy, setBusy] = useState<Language>()
  const [isTheirs, setIsTheirs] = useState(false)
  const latest = useRef(0)
  const marked = useRef<Language>(undefined)
  marked.current = useCompanyContext(slug).data?.defaultLanguage
  // What the choice under way leaves marked, for the one made before it ends.
  const left = useRef<Promise<Language | undefined>>(undefined)

  const save = async (language: Language, before: Promise<Language | undefined>) => {
    const from = await before
    try {
      await update.mutateAsync({
        change: { defaultLanguage: language },
        edited: {
          shown: (company) => company.defaultLanguage,
          from: from ?? null,
          mine: language,
        },
      })

      return { marked: language, outcome: 'saved' as const }
    } catch (error) {
      const outcome = error instanceof EditConflict ? ('theirs' as const) : ('failed' as const)

      return { marked: from, outcome }
    }
  }

  // Of several quick choices only the last one is told: the others were sent before it, in order. When it fails, the
  // app shows the one saved before it.
  const choose = async (language: Language) => {
    const change = ++latest.current
    setBusy(language)
    setIsTheirs(false)
    const saving = save(language, left.current ?? Promise.resolve(marked.current))
    left.current = saving.then((saved) => saved.marked)
    const { outcome } = await saving
    if (change !== latest.current) return
    left.current = undefined
    await showSaved()
    // Another choice while the texts loaded: that one is told.
    if (change !== latest.current) return
    if (outcome === 'theirs') {
      setIsTheirs(true)
    } else if (outcome === 'saved') {
      toast({ tone: 'success', text: i18n.t('language.saved', { ns: 'settings' }) })
    } else {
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

  return { busy, isTheirs, choose }
}

// Puts the app in the company's saved language, for whoever has chosen none in their account (null: a me without it
// is not known). It looks again once the texts are there: by then another language may be saved, or another company or
// session open. Texts that do not load leave the page as it is until the next load.
function useShowSaved(slug: string) {
  const { i18n } = useTranslation()
  const queryClient = useQueryClient()
  const router = useRouter()
  const meKey = meQueryOptions(useApiClient()).queryKey

  const savedLanguage = () => {
    const isOpen = `${router.state.location.pathname}/`.startsWith(`/c/${slug}/`)
    if (!isOpen || queryClient.getQueryData(meKey)?.language !== null) return undefined

    return queryClient.getQueryData<Language>(openedLanguageQueryKey(slug))
  }

  return async () => {
    const language = savedLanguage()
    if (!language) return
    try {
      await loadLanguage(language)
    } catch {
      return
    }
    if (language === savedLanguage()) await i18n.changeLanguage(language)
  }
}
