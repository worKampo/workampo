import { type GuideKey, HELP_GUIDES, type LegalText } from '@workampo/core/domain'
import { LANGUAGES, type Language } from '@workampo/i18n'

export const CHANGELOG_PATH = 'docs/changelog/'
/** Its RSS feed, under the page of each language. */
export const CHANGELOG_FEED = 'rss.xml'

type GuidePath = `docs/${GuideKey}/`
type LegalPath = `legal/${LegalText}/`
/** A page of the web, after its language: the landing, the help, its guides, the backoffice's, the changelog and the legal texts. */
export type PagePath = '' | 'docs/' | 'docs/bo/' | typeof CHANGELOG_PATH | GuidePath | LegalPath

export const guidePath = (key: GuideKey): GuidePath => `docs/${key}/`
export const legalPath = (key: LegalText): LegalPath => `legal/${key}/`

// The app's sign-in, in the language of the page that links to it (ADR-0047).
export const signInPath = (language: Language) => `/login?lang=${language}`

// The same page with no language in its address: the Worker answers in the visitor's own.
const anyLanguage = (path: PagePath) => `/${path.replace(/\/$/, '')}`

// The backoffice's help is for our own team, so no search engine is told of it.
const LISTED: PagePath[] = ['', 'docs/', ...HELP_GUIDES.map(({ key }) => guidePath(key))]

export function alternates(site: URL | undefined, path: PagePath) {
  return [
    ...LANGUAGES.map((language) => ({
      hreflang: language,
      href: pageUrl({ site, language, path }),
    })),
    { hreflang: 'x-default', href: new URL(anyLanguage(path), site).href },
  ]
}

export function pageUrl({
  site,
  language,
  path,
}: {
  site: URL | undefined
  language: Language
  path: PagePath
}) {
  return new URL(`/${language}/${path}`, site).href
}

/** `published`: the pages that are not in every build. */
export function sitemapXml(site: URL | undefined, published: PagePath[]) {
  const urls = [...LISTED, ...published].flatMap((path) => {
    const links = alternates(site, path)
      .map(
        ({ hreflang, href }) =>
          `<xhtml:link rel="alternate" hreflang="${hreflang}" href="${href}"/>`,
      )
      .join('')

    return LANGUAGES.map(
      (language) => `<url><loc>${pageUrl({ site, language, path })}</loc>${links}</url>`,
    )
  })

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls.join('')}</urlset>
`
}

// Example addresses until the web opens to customers (issue 435, «Antes de abrirla a clientes»).
export const CONTACT_EMAIL = 'hola@workampo.example'
export const SUPPORT_EMAIL = 'soporte@workampo.example'
export const PRIVACY_EMAIL = 'privacidad@workampo.example'
