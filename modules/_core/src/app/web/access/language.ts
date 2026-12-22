import type { QueryClient } from '@tanstack/react-query'
import type { Language } from '@workampo/i18n'
import i18next from 'i18next'
import type { ApiClient } from '#app/use-cases/_shared/api-client'
import { saveMyLanguage } from '#app/use-cases/access/session/update-me/update-me.hook'
import { browserLanguage, switchLanguage } from '../_shared/i18n/i18n'
import {
  deleteLanguageCookie,
  readLanguageCookie,
} from '../_shared/i18n/language-cookie/language-cookie'

type Me = { language?: Language | null } | null

// For the router's guards: the account's choice, then the company's default, then the choice made
// before signing in, then the browser (ADR-0047). A choice made before signing in moves to an account
// that has none; an account that has one keeps it, so a cookie left on a shared browser never overwrites it.
// A me without `language` (the sign-in's fallback when GET /api/me fails) is unknown, not none: no copy.
export async function syncLanguage(
  context: { queryClient: QueryClient; apiClient: ApiClient },
  { me, companyDefault }: { me: Me; companyDefault?: Language | undefined },
) {
  const cookie = readLanguageCookie()
  if (me?.language && cookie) deleteLanguageCookie()
  const copied = me?.language === null && cookie ? await copyToAccount(context, cookie) : undefined
  const language = copied ?? me?.language ?? companyDefault ?? cookie ?? browserLanguage()
  if (language === i18next.language) return

  try {
    await switchLanguage(language)
  } catch {
    // Texts that fail to load keep the page in its current language.
  }
}

// The cookie stays when the copy fails, so the next guard tries again.
async function copyToAccount(
  { queryClient, apiClient }: { queryClient: QueryClient; apiClient: ApiClient },
  language: Language,
) {
  try {
    await saveMyLanguage({ client: apiClient, queryClient }, language)
  } catch {
    return undefined
  }
  deleteLanguageCookie()

  return language
}
