import { rssXml } from '@workampo/core/domain'
import { helpTexts } from '@workampo/core/i18n'
import { APP_NAME, LANGUAGES, type Language } from '@workampo/i18n'
import type { APIRoute } from 'astro'
import { CHANGELOG_FEED, CHANGELOG_PATH, pageUrl } from '../_shared/addresses'
import { publishedNews } from '../_shared/published-news'

type Props = { language: Language }

// The feed of the changelog in each language, beside its page: /es/docs/changelog/rss.xml. The same entries as the
// page and, with none to publish, no feed either.
export const getStaticPaths = async () => {
  const feeds = await Promise.all(
    LANGUAGES.map(async (language) => ({
      params: { feed: `${language}/${CHANGELOG_PATH}${CHANGELOG_FEED}`.replace(/\.xml$/, '') },
      props: { language },
      news: await publishedNews(language),
    })),
  )

  return feeds.filter(({ news }) => news.length > 0).map(({ params, props }) => ({ params, props }))
}

export const GET: APIRoute<Props> = async ({ props: { language }, site }) => {
  const { title, lead } = helpTexts[language].changelog
  const page = pageUrl({ site, language, path: CHANGELOG_PATH })
  const news = await publishedNews(language)
  const items = news.map(({ name, date, entry: { data } }) => ({
    title: data.title,
    description: data.description,
    url: `${page}#${name}`,
    date,
  }))
  const feed = { title: `${title} · ${APP_NAME}`, description: lead, language, page, items }

  return new Response(rssXml({ ...feed, self: `${page}${CHANGELOG_FEED}` }), {
    headers: { 'Content-Type': 'application/xml' },
  })
}
