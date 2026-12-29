import { type CollectionEntry, getCollection } from 'astro:content'
import { newestFirst, newsDate } from '@workampo/core/domain'
import { LANGUAGES, type Language } from '@workampo/i18n'
import { CHANGELOG_PATH } from './addresses'

type Named = { name: string; entry: CollectionEntry<'changelog'> }

/** The entries of the changelog this build shows, from the newest to the oldest. With none, it has no page nor links. */
export async function publishedNews(language: Language) {
  const all = await getCollection('changelog')
  const written = (code: Language): Named[] =>
    all
      .filter(({ id }) => id.endsWith(`/${code}`))
      .map((entry) => ({ name: entry.id.slice(0, -code.length - 1), entry }))
  const own = written(language)
  for (const code of LANGUAGES) assertSame(own, written(code))

  return newestFirst(own)
    .filter(({ entry }) => __SHOWS_DRAFTS__ || !entry.data.draft)
    .map((item) => ({ ...item, date: newsDate(item.name) }))
}

/** The address of the changelog in a language, or none while there is nothing published: nothing links to it then. */
export async function newsPage(language: Language) {
  const news = await publishedNews(language)

  return news.length > 0 ? `/${language}/${CHANGELOG_PATH}` : undefined
}

export type News = Awaited<ReturnType<typeof publishedNews>>[number]

// The same entries in every language, or nothing is built: one published in a single language is missing in the others.
function assertSame(own: Named[], other: Named[]) {
  const [here, there] = [own, other].map((entries) => entries.map(described).sort().join(', '))
  if (here !== there)
    throw new Error(`Not the same changelog in every language: «${here}» and «${there}»`)
}

const described = ({ name, entry }: Named) =>
  `${name} (${entry.data.kind}${entry.data.draft ? ', draft' : ''})`
