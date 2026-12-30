import { getCollection } from 'astro:content'
import { LEGAL_TEXTS, type LegalText } from '@workampo/core/domain'
import { LANGUAGES, type Language } from '@workampo/i18n'
import { legalPath } from './addresses'

/** The legal texts this build shows, each on its own: one that is not here has no page nor links. */
export async function publishedLegal(language: Language) {
  const all = await getCollection('legal')
  const unlisted = all.filter(({ id }) => !NAMES.includes(id))
  if (unlisted.length > 0)
    throw new Error(`Not a text of LEGAL_TEXTS: ${unlisted.map(({ id }) => id).join(', ')}`)

  return LEGAL_TEXTS.map((key) => {
    const versions = LANGUAGES.map((code) => {
      const entry = all.find(({ id }) => id === `${key}/${code}`)
      if (!entry) throw new Error(`The legal text «${key}» is missing in ${code}`)

      return { code, entry }
    })
    // One version in every language, or nothing is built: people would accept different things.
    const states = new Set(versions.map(({ entry }) => stateOf(entry.data)))
    if (states.size > 1)
      throw new Error(
        `«${key}» is not the same version in every language: ${[...states].join(' / ')}`,
      )
    const own = versions.find(({ code }) => code === language)
    if (!own) throw new Error(`No legal texts in ${language}`)

    return { key, href: `/${language}/${legalPath(key)}`, entry: own.entry }
  }).filter(({ entry }) => __SHOWS_DRAFTS__ || !entry.data.draft)
}

/** The published texts as the two footers show them: what a company signs, and what is for everyone. */
export async function footerLegal(language: Language) {
  const published = await publishedLegal(language)
  const pick = (keys: LegalText[]) =>
    keys.flatMap((key) => published.filter((text) => text.key === key))

  return {
    companies: pick(['dpa', 'subprocessors']),
    everyone: pick(['notice', 'privacy', 'terms', 'cookies']),
  }
}

export type Legal = Awaited<ReturnType<typeof publishedLegal>>[number]

const NAMES = LEGAL_TEXTS.flatMap((key) => LANGUAGES.map((code) => `${key}/${code}`))

const stateOf = ({ version, updated, previous, draft }: Legal['entry']['data']) =>
  [version, updated.toISOString().slice(0, 10), ...previous, draft ? 'draft' : 'published'].join(
    ', ',
  )
