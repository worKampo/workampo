import { getEntry } from 'astro:content'
import { type GuideKey, HELP_GUIDES, HELP_TOPICS } from '@workampo/core/domain'
import { helpTexts } from '@workampo/core/i18n'
import type { Language } from '@workampo/i18n'
import { guidePath } from '../../_shared/addresses'

/** A link to a guide: its title is the one its own page has. */
export async function guideLink(lang: Language, key: GuideKey) {
  const entry = await getEntry('guides', `${lang}/${key}`)
  if (!entry) throw new Error(`The guide «${key}» has no text in ${lang}`)

  return { key, href: `/${lang}/${guidePath(key)}`, title: entry.data.title }
}

/** The topics of the help, each with its published guides. */
export function publishedTopics(lang: Language) {
  const t = helpTexts[lang].home

  return Promise.all(
    HELP_TOPICS.map(async (id) => ({
      id,
      title: t[`${id}_title`],
      text: t[`${id}_text`],
      guides: await Promise.all(
        HELP_GUIDES.filter(({ topic }) => topic === id).map(({ key }) => guideLink(lang, key)),
      ),
    })),
  )
}
