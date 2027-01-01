import { describe, expect, it } from 'vitest'
import { routeTree } from '../../../route-tree'
import { appHelpKeys, appHelpTargets, helpCoverage, helpHref } from './help-key'
import { articleKeys, articleSections } from './help-key.articles.test-support'

describe('help coverage', () => {
  it('@id:companies-359-9 E9 no help article is left without its page', () => {
    const { missing, orphans } = helpCoverage(appHelpKeys(routeTree), articleKeys())

    // pnpm help:report prints what has no article yet; it never fails for it.
    if (process.env.HELP_REPORT) {
      console.log(`HELP_MISSING ${missing.length}`)
      for (const key of missing) console.log(key)
    }
    expect(orphans, `articles with no page: ${orphans.join(', ')}`).toEqual([])
  })

  it('@id:public-site-779-1 every section the app opens is in its guide, in every language', () => {
    const asked = appHelpTargets(routeTree).filter(({ section }) => section !== undefined)
    expect(asked.map((target) => helpHref({ ...target, language: 'es' }))).toEqual(
      expect.arrayContaining([
        '/docs/team?lang=es#invite',
        '/docs/team?lang=es#invitation',
        '/docs/team?lang=es#member',
        '/docs/history?lang=es#entry',
      ]),
    )

    const lost = ['es', 'en', 'ca'].flatMap((language) =>
      asked
        .filter(({ key, section = '' }) => !articleSections(language, key).includes(section))
        .map((target) => helpHref({ ...target, language })),
    )
    expect(lost).toEqual([])
  })
})
