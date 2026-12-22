import { createRoute } from '@tanstack/react-router'
import { describe, expect, it } from 'vitest'
import { rootRoute } from '../../router/_shared/root-route'
import type { PageMeta } from '../help.test-support'
import { appHelpKeys, drawerHelpKeyOf, helpCoverage } from './help-key'

// First wave of ticket #369: drawers declared in a route (`staticData.drawers`) and their help keys.

const at = (fullPath: string, staticData?: PageMeta) => ({
  fullPath,
  ...(staticData && { staticData }),
})
const item = { param: 'item' }

describe('drawerHelpKeyOf', () => {
  it('@id:companies-369-6 E6 the key is the page key plus the name of the param', () => {
    expect(drawerHelpKeyOf(at('/c/$slug/ajustes', { drawers: [item] }), item)).toEqual({
      key: 'ajustes/item',
    })
    expect(drawerHelpKeyOf(at('/c/$slug/', { drawers: [item] }), item)).toEqual({
      key: 'home/item',
    })
    expect(drawerHelpKeyOf(at('/c/$slug/team/$memberId/roles'), { param: 'role' })).toEqual({
      key: 'team/roles/role',
    })
  })

  it('@id:companies-369-6 E6 the page key goes with its tab, and the default tab when it is invalid', () => {
    const settings = at('/c/$slug/settings', { tabs: ['general', 'advanced'], drawers: [item] })

    expect(drawerHelpKeyOf(settings, item)).toEqual({ key: 'settings/general/item' })
    expect(drawerHelpKeyOf(settings, item, { tab: 'advanced' })).toEqual({
      key: 'settings/advanced/item',
    })
    expect(drawerHelpKeyOf(settings, item, { tab: 'nope' })).toEqual({
      key: 'settings/general/item',
    })
  })

  it('@id:companies-369-6 E6 a page that names its own key gives its drawers that key plus the param', () => {
    expect(drawerHelpKeyOf(at('/c/$slug/people', { help: 'team#roles' }), item)).toEqual({
      key: 'team/item',
    })
  })

  it('@id:companies-369-6 E6 the backoffice prefix goes first', () => {
    expect(drawerHelpKeyOf(at('/c/$slug/team'), item, {}, { prefix: 'bo/' })).toEqual({
      key: 'bo/team/item',
    })
  })

  it('@id:companies-369-6 E6 a declared help replaces the key, with its section', () => {
    expect(drawerHelpKeyOf(at('/c/$slug/team'), { param: 'item', help: 'team/members' })).toEqual({
      key: 'team/members',
    })
    expect(
      drawerHelpKeyOf(at('/c/$slug/team'), { param: 'item', help: 'team/members#roles' }),
    ).toEqual({ key: 'team/members', section: 'roles' })
  })

  it('@id:companies-369-6 E6 a help that is only a section is the key of the page with that section', () => {
    expect(drawerHelpKeyOf(at('/c/$slug/team'), { param: 'item', help: '#fichas' })).toEqual({
      key: 'team',
      section: 'fichas',
    })
    expect(
      drawerHelpKeyOf(at('/c/$slug/settings', { tabs: ['general', 'advanced'] }), {
        param: 'item',
        help: '#fichas',
      }),
    ).toEqual({ key: 'settings/general', section: 'fichas' })
  })

  it('@id:companies-369-6 E6 help: false has no key, and a page with help: false has none for its drawers', () => {
    // Control: the same drawer does have a key when nothing says otherwise.
    expect(drawerHelpKeyOf(at('/c/$slug/team'), item)).toEqual({ key: 'team/item' })

    expect(drawerHelpKeyOf(at('/c/$slug/team'), { param: 'item', help: false })).toBeNull()
    expect(drawerHelpKeyOf(at('/c/$slug/team', { help: false }), item)).toBeNull()
  })

  it('@id:companies-369-6 E6 a page with no key of its own, like the root, has no key for a drawer', () => {
    // Control: the same drawer does have a key on a page that has one.
    expect(drawerHelpKeyOf(at('/c/$slug/team'), item)).toEqual({ key: 'team/item' })

    expect(drawerHelpKeyOf(at('/'), item)).toBeNull()
  })

  it('@id:companies-369-6 E6 the name of the param is kept as it is, unicode too', () => {
    expect(drawerHelpKeyOf(at('/c/$slug/team'), { param: 'ñandú-日本' })).toEqual({
      key: 'team/ñandú-日本',
    })
  })
})

describe('appHelpKeys with drawers', () => {
  const group = createRoute({ getParentRoute: () => rootRoute, path: '/c/$slug' })
  const leaf = (path: string, staticData?: PageMeta) =>
    createRoute({ getParentRoute: () => group, path, ...(staticData && { staticData }) })
  const treeOf = (...leaves: ReturnType<typeof leaf>[]) =>
    rootRoute.addChildren([group.addChildren(leaves)])

  it('@id:companies-369-7 E7 lists «<page>/item» for a page that declares its drawer, beside the page', () => {
    const tree = treeOf(leaf('team', { drawers: [item] }), leaf('billing'))

    expect(appHelpKeys(tree)).toEqual(['billing', 'team', 'team/item'])
  })

  it('@id:companies-369-7 E7 each tab of the page has its own key for the drawer', () => {
    const tree = treeOf(leaf('settings', { tabs: ['general', 'advanced'], drawers: [item] }))

    expect(appHelpKeys(tree)).toEqual([
      'settings/advanced',
      'settings/advanced/item',
      'settings/general',
      'settings/general/item',
    ])
  })

  it('@id:companies-369-7 E7 a drawer that names its help lists that key, and help: false lists none', () => {
    const tree = treeOf(
      leaf('team', {
        drawers: [
          { param: 'role', help: 'team/members' },
          { param: 'hidden', help: false },
          { param: 'item' },
        ],
      }),
    )

    expect(appHelpKeys(tree)).toEqual(['team', 'team/item', 'team/members'])
  })

  it('@id:companies-369-7 E7 two drawers on the same key count once, and the backoffice prefix goes on each', () => {
    const tree = treeOf(
      leaf('team', {
        drawers: [
          { param: 'a', help: 'team/members' },
          { param: 'b', help: 'team/members' },
        ],
      }),
    )

    expect(appHelpKeys(tree, { prefix: 'bo/' })).toEqual(['bo/team', 'bo/team/members'])
  })

  it('@id:companies-369-7 E7 a page with help: false lists no key for its drawers', () => {
    // Control: the page below does list its drawer.
    const tree = treeOf(
      leaf('hidden', { help: false, drawers: [item] }),
      leaf('team', { drawers: [item] }),
    )

    expect(appHelpKeys(tree)).toEqual(['team', 'team/item'])
  })

  it('@id:companies-369-7 E7 the check reports «<page>/item» as missing while its article does not exist, and not once it does', () => {
    const tree = treeOf(leaf('team', { drawers: [item] }))

    expect(helpCoverage(appHelpKeys(tree), ['team'])).toEqual({
      missing: ['team/item'],
      orphans: [],
    })
    expect(helpCoverage(appHelpKeys(tree), ['team', 'team/item'])).toEqual({
      missing: [],
      orphans: [],
    })
  })
})
