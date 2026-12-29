import { HELP_GUIDES, LEGAL_TEXTS } from '@workampo/core/domain'
import { LANGUAGES, type Language } from '@workampo/i18n'
import { CHANGELOG_PATH, guidePath, legalPath, type PagePath } from '../_shared/addresses'

/** The page's language as one of ours: Starlight hands it as plain text. */
export function siteLanguage(lang: string): Language {
  const language = LANGUAGES.find((code) => code === lang)
  if (!language) throw new Error(`A page of the site has no language of ours: ${lang}`)

  return language
}

/** The guide an address shows, if it is one of the published. The app's «?» opens it with no slash at the end. */
export function guideOf(pathname: string) {
  return HELP_GUIDES.find(({ key }) => isPage(pathname, guidePath(key)))
}

/** Whether an address is the changelog's: the app opens it with no slash at the end, too. */
export const isChangelog = (pathname: string) => isPage(pathname, CHANGELOG_PATH)

/** The legal text an address shows. */
export const legalOf = (pathname: string) =>
  LEGAL_TEXTS.find((key) => isPage(pathname, legalPath(key)))

export function sitePath(pathname: string): PagePath {
  const guide = guideOf(pathname)
  if (guide) return guidePath(guide.key)
  if (isChangelog(pathname)) return CHANGELOG_PATH
  const legal = legalOf(pathname)
  if (legal) return legalPath(legal)

  return pathname.includes('/docs/bo') ? 'docs/bo/' : 'docs/'
}

function isPage(pathname: string, path: PagePath) {
  const address = pathname.endsWith('/') ? pathname : `${pathname}/`

  return address.endsWith(`/${path}`)
}
