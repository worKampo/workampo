import { LANGUAGES, type Language } from '@workampo/i18n'

// `/` answers in the browser's language, so it is the address for every other one.
export function alternates(site: URL | undefined) {
  return [
    ...LANGUAGES.map((language) => ({ hreflang: language, href: landingUrl(site, language) })),
    { hreflang: 'x-default', href: new URL('/', site).href },
  ]
}

export function landingUrl(site: URL | undefined, language: Language) {
  return new URL(`/${language}/`, site).href
}

export function sitemapXml(site: URL | undefined) {
  const links = alternates(site)
    .map(
      ({ hreflang, href }) => `<xhtml:link rel="alternate" hreflang="${hreflang}" href="${href}"/>`,
    )
    .join('')
  const urls = LANGUAGES.map(
    (language) => `<url><loc>${landingUrl(site, language)}</loc>${links}</url>`,
  )

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls.join('')}</urlset>
`
}

// Example addresses until the web opens to customers (issue 435, «Antes de abrirla a clientes»).
export const CONTACT_EMAIL = 'hola@workampo.example'
export const SUPPORT_EMAIL = 'soporte@workampo.example'
