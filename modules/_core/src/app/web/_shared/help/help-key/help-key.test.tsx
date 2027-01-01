import { createRoute } from '@tanstack/react-router'
import { describe, expect, it } from 'vitest'
import { routeTree } from '../../../route-tree'
import { rootRoute } from '../../router/_shared/root-route'
import { HELP_PUBLISHED } from '../_shared/help-switch'
import type { PageMeta } from '../help.test-support'
import { appHelpKeys, helpCoverage, helpHref, helpKeyOf } from './help-key'

const at = (fullPath: string, staticData?: PageMeta) => ({
  fullPath,
  ...(staticData && { staticData }),
})

describe('helpKeyOf', () => {
  it('@id:companies-359-6 E6 the key is the route without the company slug, and Inicio is «home»', () => {
    expect(helpKeyOf(at('/c/$slug/'))).toEqual({ key: 'home' })
    expect(helpKeyOf(at('/companies'))).toEqual({ key: 'companies' })
    expect(helpKeyOf(at('/companies/new'))).toEqual({ key: 'companies/new' })
    expect(helpKeyOf(at('/c/$slug/team'))).toEqual({ key: 'team' })
  })

  it('@id:companies-359-6 E6 a route with several $params keeps its names out and its words in', () => {
    expect(helpKeyOf(at('/c/$slug/team/$memberId/roles/$roleId'))).toEqual({ key: 'team/roles' })
  })

  it('@id:companies-359-6 E6 a long path of unicode words is kept as it is', () => {
    const word = 'ñandú-日本'.repeat(20)

    expect(helpKeyOf(at(`/c/$slug/${word}/$id`))).toEqual({ key: word })
  })

  it('@id:companies-359-11 E11 a page can name its key, with a section', () => {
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

  it('@id:companies-359-10 E10 help: false has no key', () => {
    expect(helpKeyOf(at('/c/$slug/$', { help: false, link: false }))).toBeNull()
    expect(helpKeyOf(at('/login', { help: false }))).toBeNull()
  })

  it('@id:companies-359-6 E6 a tab adds itself to the key; no tab or an invalid one is the default', () => {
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

  it('@id:companies-359-6 E6 the search of a page without tabs does not change its key', () => {
    expect(helpKeyOf(at('/c/$slug/team'), { tab: 'advanced', q: 'x' })).toEqual({ key: 'team' })
  })

  it('@id:companies-359-11 E11 a tab and a section go together', () => {
    expect(
      helpKeyOf(at('/c/$slug/settings', { tabs: ['general', 'advanced'], help: 'settings#top' }), {
        tab: 'advanced',
      }),
    ).toEqual({ key: 'settings/advanced', section: 'top' })
  })

  it('@id:companies-359-6 E6 the backoffice prefix goes first', () => {
    expect(helpKeyOf(at('/c/$slug/team'), {}, { prefix: 'bo/' })).toEqual({ key: 'bo/team' })
    expect(helpKeyOf(at('/c/$slug/'), {}, { prefix: 'bo/' })).toEqual({ key: 'bo/home' })
    expect(
      helpKeyOf(at('/c/$slug/settings', { tabs: ['general'] }), {}, { prefix: 'bo/' }),
    ).toEqual({ key: 'bo/settings/general' })
  })
})

describe('helpHref', () => {
  it('@id:companies-359-6 E6 is /docs/<key> in the language of the app, with the section after a hash', () => {
    const language = 'ca'
    expect(helpHref({ key: 'home', language })).toBe('/docs/home?lang=ca')
    expect(helpHref({ key: 'settings/advanced', language })).toBe('/docs/settings/advanced?lang=ca')
    expect(helpHref({ key: 'home', section: 'primeros-pasos', language })).toBe(
      '/docs/home?lang=ca#primeros-pasos',
    )
    expect(helpHref({ key: 'bo/team', language })).toBe('/docs/bo/team?lang=ca')
    expect(helpHref({ language })).toBe('/docs?lang=ca')
  })
})

describe('appHelpKeys', () => {
  it('@id:companies-359-10 E10 the app of today, each tab of Roles with its own: no login, no root, no not-found splat', () => {
    expect(appHelpKeys(routeTree)).toEqual([
      'account',
      'companies',
      'companies/new',
      'history',
      'home',
      'roles/admin',
      'roles/member',
      'roles/owner',
      'roles/viewer',
      'settings',
      'structure',
      'team',
    ])
  })

  it('@id:companies-359-8 E8 every leaf with help on counts once, each tab expanded, sorted', () => {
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

  it('@id:companies-359-6 E6 the backoffice prefix goes on every key', () => {
    const group = createRoute({ getParentRoute: () => rootRoute, path: '/c/$slug' })
    const tree = rootRoute.addChildren([
      group.addChildren([createRoute({ getParentRoute: () => group, path: 'team' })]),
    ])

    expect(appHelpKeys(tree, { prefix: 'bo/' })).toEqual(['bo/team'])
  })
})

describe('helpCoverage', () => {
  it('@id:companies-359-8 E8 a key with no article is missing, and nothing else is', () => {
    expect(helpCoverage(['companies', 'home'], ['home'])).toEqual({
      missing: ['companies'],
      orphans: [],
    })
  })

  it('@id:companies-359-9 E9 an article with no page is an orphan, named', () => {
    expect(helpCoverage(['home'], ['home', 'team/old'])).toEqual({
      missing: [],
      orphans: ['team/old'],
    })
  })

  it('@id:companies-359-9 E9 an article that is the parent of a key is not an orphan, and the key is still missing', () => {
    expect(helpCoverage(['team/member', 'team/invite'], ['team'])).toEqual({
      missing: ['team/invite', 'team/member'],
      orphans: [],
    })
    // Only a parent by path: «team» is no parent of «teams/x».
    expect(helpCoverage(['teams/x'], ['team']).orphans).toEqual(['team'])
  })

  it('the guide of an invitation is admitted by its name with no page, and only that one', () => {
    const { orphans } = helpCoverage(['home'], ['invitation', 'invitation/old', 'invitations'])

    expect(orphans).toEqual(['invitation/old', 'invitations'])
  })

  it('@id:companies-359-8 E8 the keys of the backoffice are not reported while it has one page', () => {
    expect(helpCoverage(['bo/team', 'bo/audit', 'home'], ['home', 'bo']).missing).toEqual([])
    expect(helpCoverage(['bo/team', 'home'], ['home', 'bo']).orphans).toEqual([])
    // The article «bo» belongs to the backoffice pages; without them it is an orphan.
    expect(helpCoverage(['home'], ['home', 'bo']).orphans).toEqual(['bo'])
  })

  it('@id:companies-359-8 E8 with nothing on either side there is nothing to report', () => {
    expect(helpCoverage([], [])).toEqual({ missing: [], orphans: [] })
  })

  it('@id:companies-359-9 E9 several orphans and missing keys come sorted', () => {
    expect(helpCoverage(['zeta', 'alfa'], ['team/old', 'a/b']).orphans).toEqual(['a/b', 'team/old'])
    expect(helpCoverage(['zeta', 'alfa'], []).missing).toEqual(['alfa', 'zeta'])
  })
})

describe('the global switch', () => {
  it('@id:companies-359-7 E7 is on since /docs is published', () => {
    expect(HELP_PUBLISHED).toBe(true)
  })
})
