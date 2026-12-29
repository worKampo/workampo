import { HELP_GUIDES } from '@workampo/core/domain'
import { LANGUAGES, type Language } from '@workampo/i18n'
import { guidePath, type PagePath } from '../_shared/addresses'

/** The page's language as one of ours: Starlight hands it as plain text. */
export function siteLanguage(lang: string): Language {
  const language = LANGUAGES.find((code) => code === lang)
  if (!language) throw new Error(`A page of the site has no language of ours: ${lang}`)

  return language
}

/** The guide an address shows, if it is one of the published. The app's «?» opens it with no slash at the end. */
export function guideOf(pathname: string) {
  const address = pathname.endsWith('/') ? pathname : `${pathname}/`

  return HELP_GUIDES.find(({ key }) => address.endsWith(`/${guidePath(key)}`))
}

export function sitePath(pathname: string): PagePath {
  const guide = guideOf(pathname)
  if (guide) return guidePath(guide.key)

  return pathname.includes('/docs/bo') ? 'docs/bo/' : 'docs/'
}
