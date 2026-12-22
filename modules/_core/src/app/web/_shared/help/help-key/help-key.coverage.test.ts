import { describe, expect, it } from 'vitest'
import { routeTree } from '../../../route-tree'
import { appHelpKeys, helpCoverage } from './help-key'
import { articleKeys } from './help-key.articles.test-support'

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
})
