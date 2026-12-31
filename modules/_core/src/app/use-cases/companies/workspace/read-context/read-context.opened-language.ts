import type { QueryClient } from '@tanstack/react-query'
import type { Language } from '@workampo/i18n'
import { openedLanguageQueryKey } from '../../_api/query-keys'

// The company's context is asked for again while someone works, and may bring another default language: whoever has
// none of their own sees it the next time they load the app, not on their next click (ticket #303).
export function openedLanguage(
  queryClient: QueryClient,
  { slug, defaultLanguage }: { slug: string; defaultLanguage: Language },
): Language {
  const key = openedLanguageQueryKey(slug)
  const opened = queryClient.getQueryData<Language>(key)
  if (opened) return opened
  // Nothing observes it, so by default it would be forgotten in minutes.
  queryClient.setQueryDefaults(key, { gcTime: Number.POSITIVE_INFINITY })
  queryClient.setQueryData(key, defaultLanguage)

  return defaultLanguage
}
