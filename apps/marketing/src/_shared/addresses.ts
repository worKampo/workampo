import { LANGUAGES, type Language } from '@workampo/i18n'

/** A page of the web, after its language: the landing, the help and the backoffice's help. */
export type PagePath = '' | 'docs/' | 'docs/bo/'

// The same page with no language in its address: the Worker answers in the visitor's own.
const ANY_LANGUAGE = { '': '/', 'docs/': '/docs', 'docs/bo/': '/docs/bo' } as const

// The backoffice's help is for our own team, so no search engine is told of it.
const LISTED: PagePath[] = ['', 'docs/']

export function alternates(site: URL | undefined, path: PagePath) {
  return [
    ...LANGUAGES.map((language) => ({
      hreflang: language,
      href: pageUrl({ site, language, path }),
    })),
    { hreflang: 'x-default', href: new URL(ANY_LANGUAGE[path], site).href },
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

export function sitemapXml(site: URL | undefined) {
  const urls = LISTED.flatMap((path) => {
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
