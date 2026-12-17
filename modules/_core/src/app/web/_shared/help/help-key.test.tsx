import { createRoute } from '@tanstack/react-router'
import { describe, expect, it } from 'vitest'
import { routeTree } from '../../route-tree'
import { rootRoute } from '../router/root-route'
import { loadHelpKey, loadHelpSwitch, type PageMeta } from './help.test-support'

const at = (fullPath: string, staticData?: PageMeta) => ({
  fullPath,
  ...(staticData && { staticData }),
})

describe('helpKeyOf', () => {
  it.fails('@id:companies-359-6 E6 the key is the route without the company slug, and Inicio is «home»', async () => {
    const { helpKeyOf } = await loadHelpKey()

    expect(helpKeyOf(at('/c/$slug/'))).toEqual({ key: 'home' })
    expect(helpKeyOf(at('/companies'))).toEqual({ key: 'companies' })
    expect(helpKeyOf(at('/companies/new'))).toEqual({ key: 'companies/new' })
    expect(helpKeyOf(at('/c/$slug/team'))).toEqual({ key: 'team' })
  })

  it.fails('@id:companies-359-6 E6 a route with several $params keeps its names out and its words in', async () => {
    const { helpKeyOf } = await loadHelpKey()

    expect(helpKeyOf(at('/c/$slug/team/$memberId/roles/$roleId'))).toEqual({ key: 'team/roles' })
  })

  it.fails('@id:companies-359-6 E6 a long path of unicode words is kept as it is', async () => {
    const { helpKeyOf } = await loadHelpKey()
    const word = 'ñandú-日本'.repeat(20)

    expect(helpKeyOf(at(`/c/$slug/${word}/$id`))).toEqual({ key: word })
  })

  it.fails('@id:companies-359-11 E11 a page can name its key, with a section', async () => {
    const { helpKeyOf } = await loadHelpKey()

    expect(helpKeyOf(at('/c/$slug/team', { help: 'home#primeros-pasos' }))).toEqual({
      key: 'home',
      section: 'primeros-pasos',
    })
    expect(helpKeyOf(at('/c/$slug/team', { help: 'team#roles' }))).toEqual({
      key: 'team',
      section: 'roles',
    })
    expect(helpKeyOf(at('/c/$slug/team', { help: 'billing' }))).toEqual({ key: 'billing' })
  })

  it.fails('@id:companies-359-10 E10 help: false has no key', async () => {
    const { helpKeyOf } = await loadHelpKey()

    expect(helpKeyOf(at('/c/$slug/$', { help: false, link: false }))).toBeNull()
    expect(helpKeyOf(at('/login', { help: false }))).toBeNull()
  })

  it.fails('@id:companies-359-6 E6 a tab adds itself to the key; no tab or an invalid one is the default', async () => {
    const { helpKeyOf } = await loadHelpKey()
    const settings = at('/c/$slug/settings', { tabs: ['general', 'advanced'] })

    expect(helpKeyOf(settings)).toEqual({ key: 'settings/general' })
    expect(helpKeyOf(settings, {})).toEqual({ key: 'settings/general' })
    expect(helpKeyOf(settings, { tab: 'advanced' })).toEqual({ key: 'settings/advanced' })
    expect(helpKeyOf(settings, { tab: 'general' })).toEqual({ key: 'settings/general' })
    expect(helpKeyOf(settings, { tab: 'nope' })).toEqual({ key: 'settings/general' })
    expect(helpKeyOf(settings, { tab: ['advanced'] })).toEqual({ key: 'settings/general' })
    expect(helpKeyOf(settings, { tab: 7 })).toEqual({ key: 'settings/general' })
    expect(helpKeyOf(settings, { tab: '' })).toEqual({ key: 'settings/general' })
  })

  it.fails('@id:companies-359-6 E6 the search of a page without tabs does not change its key', async () => {
    const { helpKeyOf } = await loadHelpKey()

    expect(helpKeyOf(at('/c/$slug/team'), { tab: 'advanced', q: 'x' })).toEqual({ key: 'team' })
  })

  it.fails('@id:companies-359-11 E11 a tab and a section go together', async () => {
    const { helpKeyOf } = await loadHelpKey()

    expect(
      helpKeyOf(at('/c/$slug/settings', { tabs: ['general', 'advanced'], help: 'settings#top' }), {
        tab: 'advanced',
      }),
    ).toEqual({ key: 'settings/advanced', section: 'top' })
  })

  it.fails('@id:companies-359-6 E6 the backoffice prefix goes first', async () => {
    const { helpKeyOf } = await loadHelpKey()

    expect(helpKeyOf(at('/c/$slug/team'), {}, { prefix: 'bo/' })).toEqual({ key: 'bo/team' })
    expect(helpKeyOf(at('/c/$slug/'), {}, { prefix: 'bo/' })).toEqual({ key: 'bo/home' })
    expect(
      helpKeyOf(at('/c/$slug/settings', { tabs: ['general'] }), {}, { prefix: 'bo/' }),
    ).toEqual({ key: 'bo/settings/general' })
  })
})

describe('helpHref', () => {
  it.fails('@id:companies-359-6 E6 is /docs/<key>, with the section after a hash', async () => {
    const { helpHref } = await loadHelpKey()

    expect(helpHref({ key: 'home' })).toBe('/docs/home')
    expect(helpHref({ key: 'settings/advanced' })).toBe('/docs/settings/advanced')
    expect(helpHref({ key: 'home', section: 'primeros-pasos' })).toBe('/docs/home#primeros-pasos')
    expect(helpHref({ key: 'bo/team' })).toBe('/docs/bo/team')
  })
})

describe('appHelpKeys', () => {
  it.fails('@id:companies-359-10 E10 the app of today has three keys: no login, no root, no not-found splat', async () => {
    const { appHelpKeys } = await loadHelpKey()

    expect(appHelpKeys(routeTree)).toEqual(['companies', 'companies/new', 'home'])
  })

  it.fails('@id:companies-359-8 E8 every leaf with help on counts once, each tab expanded, sorted', async () => {
    const { appHelpKeys } = await loadHelpKey()
    const group = createRoute({ getParentRoute: () => rootRoute, path: '/c/$slug' })
    const leaf = (path: string, staticData?: PageMeta) =>
      createRoute({ getParentRoute: () => group, path, ...(staticData && { staticData }) })
    const tree = rootRoute.addChildren([
      group.addChildren([
        leaf('/'),
        leaf('team'),
        // Two routes onto the same key count once.
        leaf('people', { help: 'team#roles' }),
        leaf('settings', { tabs: ['general', 'advanced'] }),
        leaf('team/$memberId/roles/$roleId'),
        // Splat and opt-outs are not pages with help.
        leaf('$', { help: false, link: false }),
        leaf('hidden', { help: false }),
      ]),
    ])

    expect(appHelpKeys(tree)).toEqual([
      'home',
      'settings/advanced',
      'settings/general',
      'team',
      'team/roles',
    ])
  })

  it.fails('@id:companies-359-6 E6 the backoffice prefix goes on every key', async () => {
    const { appHelpKeys } = await loadHelpKey()
    const group = createRoute({ getParentRoute: () => rootRoute, path: '/c/$slug' })
    const tree = rootRoute.addChildren([
      group.addChildren([createRoute({ getParentRoute: () => group, path: 'team' })]),
    ])

    expect(appHelpKeys(tree, { prefix: 'bo/' })).toEqual(['bo/team'])
  })
})

describe('helpCoverage', () => {
  it.fails('@id:companies-359-8 E8 a key with no article is missing, and nothing else is', async () => {
    const { helpCoverage } = await loadHelpKey()

    expect(helpCoverage(['companies', 'home'], ['home'])).toEqual({
      missing: ['companies'],
      orphans: [],
    })
  })

  it.fails('@id:companies-359-9 E9 an article with no page is an orphan, named', async () => {
    const { helpCoverage } = await loadHelpKey()

    expect(helpCoverage(['home'], ['home', 'team/old'])).toEqual({
      missing: [],
      orphans: ['team/old'],
    })
  })

  it.fails('@id:companies-359-9 E9 an article that is the parent of a key is not an orphan, and the key is still missing', async () => {
    const { helpCoverage } = await loadHelpKey()

    expect(helpCoverage(['team/member', 'team/invite'], ['team'])).toEqual({
      missing: ['team/invite', 'team/member'],
      orphans: [],
    })
    // Only a parent by path: «team» is no parent of «teams/x».
    expect(helpCoverage(['teams/x'], ['team']).orphans).toEqual(['team'])
  })

  it.fails('@id:companies-359-8 E8 the keys of the backoffice are not reported while it has one page', async () => {
    const { helpCoverage } = await loadHelpKey()

    expect(helpCoverage(['bo/team', 'bo/audit', 'home'], ['home', 'bo']).missing).toEqual([])
    expect(helpCoverage(['bo/team', 'home'], ['home', 'bo']).orphans).toEqual([])
    // The article «bo» belongs to the backoffice pages; without them it is an orphan.
    expect(helpCoverage(['home'], ['home', 'bo']).orphans).toEqual(['bo'])
  })

  it.fails('@id:companies-359-8 E8 with nothing on either side there is nothing to report', async () => {
    const { helpCoverage } = await loadHelpKey()

    expect(helpCoverage([], [])).toEqual({ missing: [], orphans: [] })
  })

  it.fails('@id:companies-359-9 E9 several orphans and missing keys come sorted', async () => {
    const { helpCoverage } = await loadHelpKey()

    expect(helpCoverage(['zeta', 'alfa'], ['team/old', 'a/b']).orphans).toEqual(['a/b', 'team/old'])
    expect(helpCoverage(['zeta', 'alfa'], []).missing).toEqual(['alfa', 'zeta'])
  })
})

describe('the global switch', () => {
  it.fails('@id:companies-359-7 E7 is off until PRD #15 publishes /docs', async () => {
    const { HELP_PUBLISHED } = await loadHelpSwitch()

    expect(HELP_PUBLISHED).toBe(false)
  })
})
