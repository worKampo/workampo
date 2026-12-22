// Note 618: the UI pass looks at the app, in screenshots taken next to the mockup's, at every size
// and theme.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { test } from 'node:test'
import { assertScreen, mockupUrl, shotPlan } from './shots.mjs'

const PAGE = 'http://localhost:8770/screens/app/Structure.dc.html'
const APP = 'http://localhost:8787/companies/BKR/structure'
const DIR = join('.work', 'screens-73')

test('the plan takes the app and the mockup at desktop, tablet and mobile, light and dark', () => {
  const plan = shotPlan({
    dir: DIR,
    name: 'structure-tree',
    app: APP,
    mockup: PAGE,
    hasPage: () => true,
  })
  assert.equal(plan.length, 12)
  const names = plan.map((shot) => shot.file.slice(DIR.length + 1))
  for (const size of ['desktop', 'tablet', 'mobile'])
    for (const theme of ['light', 'dark'])
      for (const side of ['app', 'prototype'])
        assert.ok(names.includes(`structure-tree-${size}-${theme}-${side}.png`))
  const mobileDark = plan.find((s) => s.size === 'mobile' && s.theme === 'dark' && s.side === 'app')
  assert.deepEqual(mobileDark.viewport, { width: 390, height: 844 })
  assert.equal(mobileDark.url, APP)
})

test("the mockup is the prototype's file for the size, with its theme fixed by ?theme=", () => {
  const has = () => true
  assert.equal(
    mockupUrl(PAGE, { size: 'desktop', theme: 'dark', hasPage: has }),
    `${PAGE}?theme=dark`,
  )
  assert.equal(
    mockupUrl(PAGE, { size: 'mobile', theme: 'light', hasPage: has }),
    'http://localhost:8770/screens/app/Structure.phone.dc.html?theme=light',
  )
  assert.equal(
    mockupUrl(PAGE, { size: 'tablet', theme: 'light', hasPage: has }),
    'http://localhost:8770/screens/app/Structure.tablet.dc.html?theme=light',
  )
})

test('a mockup with no file for a size is compared as it is at that size', () => {
  assert.equal(
    mockupUrl(PAGE, { size: 'mobile', theme: 'dark', hasPage: () => false }),
    `${PAGE}?theme=dark`,
  )
})

test('a page given with a query finds its variants all the same, its theme set per shot', () => {
  const probed = []
  const hasPage = (href) => {
    probed.push(href)
    return true
  }
  assert.equal(
    mockupUrl(`${PAGE}?theme=dark`, { size: 'mobile', theme: 'light', hasPage }),
    'http://localhost:8770/screens/app/Structure.phone.dc.html?theme=light',
  )
  assert.deepEqual(probed, ['http://localhost:8770/screens/app/Structure.phone.dc.html'])
})

test('the name is <screen>-<state> in lower case', () => {
  assert.throws(
    () =>
      shotPlan({ dir: DIR, name: 'Structure tree', app: APP, mockup: PAGE, hasPage: () => true }),
    /--name takes <screen>-<state>/,
  )
})

test("an app screenshot that landed on the sign-in page is refused; the mockup's never is", () => {
  const app = { side: 'app', url: APP }
  assert.throws(() => assertScreen(app, 'http://localhost:8787/login?returnTo=x'), /sign-in page/)
  assert.doesNotThrow(() => assertScreen(app, APP))
  assert.doesNotThrow(() => assertScreen({ side: 'prototype', url: PAGE }, 'http://x/login'))
})

test('with no mockup, only the app is taken, at every size and theme', () => {
  const plan = shotPlan({ dir: DIR, name: 'units-row', app: APP, hasPage: () => true })
  assert.equal(plan.length, 6)
  assert.ok(plan.every((shot) => shot.side === 'app'))
})
