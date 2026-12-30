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
import { forgetPageLanguage, readPageLanguage } from '../_shared/i18n/page-language/page-language'
import type { RouterContext } from '../_shared/router/_shared/root-route'

type Me = { language?: Language | null } | null

// For the router's guards: the account's choice, then the company's default, then the choice made
// before signing in, then the page that led to the sign-in, then the browser (ADR-0047). A choice made before
// signing in moves to an account that has none; an account that has one keeps it, so a cookie left on a shared
// browser never overwrites it.
// The page's language lasts until the account or the company says its own. `fromPage: false` leaves it out: an
// invitation has its own rules.
// A me without `language` (the sign-in's fallback when GET /api/me fails) is unknown, not none: no copy.
export async function syncLanguage(
  context: Pick<RouterContext, 'queryClient' | 'apiClient' | 'browser'>,
  {
    me,
    companyDefault,
    fromPage = true,
  }: { me: Me; companyDefault?: Language | undefined; fromPage?: boolean },
) {
  const { storage } = context.browser
  const cookie = readLanguageCookie()
  if (me?.language && cookie) deleteLanguageCookie()
  const copied = me?.language === null && cookie ? await copyToAccount(context, cookie) : undefined
  const said = copied ?? me?.language ?? companyDefault
  if (said) forgetPageLanguage(storage)
  const ofPage = fromPage ? readPageLanguage(storage) : undefined
  const language = said ?? cookie ?? ofPage ?? browserLanguage()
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
