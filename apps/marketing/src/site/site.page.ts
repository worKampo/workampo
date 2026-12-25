import { LANGUAGES, type Language } from '@workampo/i18n'
import type { PagePath } from '../_shared/addresses'

/** The page's language as one of ours: Starlight hands it as plain text. */
export function siteLanguage(lang: string): Language {
  const language = LANGUAGES.find((code) => code === lang)
  if (!language) throw new Error(`A page of the site has no language of ours: ${lang}`)

  return language
}

export function sitePath(pathname: string): PagePath {
  return pathname.includes('/docs/bo') ? 'docs/bo/' : 'docs/'
}
