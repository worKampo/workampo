import { LANGUAGES } from '@workampo/i18n'
import type { APIRoute } from 'astro'
import { CHANGELOG_PATH, legalPath, sitemapXml } from '../_shared/addresses'
import { publishedLegal } from '../_shared/published-legal'
import { newsPage } from '../_shared/published-news'

export const GET: APIRoute = async ({ site }) => {
  // Every language has the same entries and texts, so any of them says which there are.
  const [language] = LANGUAGES
  const news = (await newsPage(language)) ? ([CHANGELOG_PATH] as const) : []
  const legal = (await publishedLegal(language)).map(({ key }) => legalPath(key))

  return new Response(sitemapXml(site, [...news, ...legal]), {
    headers: { 'Content-Type': 'application/xml' },
  })
}
