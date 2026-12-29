import { LANGUAGES } from '@workampo/i18n'
import type { APIRoute } from 'astro'
import { sitemapXml } from '../_shared/addresses'
import { newsPage } from '../_shared/published-news'

export const GET: APIRoute = async ({ site }) => {
  // Every language has the same entries, so any of them says whether there are.
  const hasNews = (await newsPage(LANGUAGES[0])) !== undefined

  return new Response(sitemapXml(site, hasNews), { headers: { 'Content-Type': 'application/xml' } })
}
