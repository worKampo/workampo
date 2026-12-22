// The screenshots of `pnpm work screens`: a screen of the local app and its mockup in the
// `prototype`, at desktop, tablet and mobile, in light and dark, taken with Playwright, for the
// reviewer's `ui` pass (docs/procedures/verify-package.md). Note 618: the tooltips of N#587 and the
// Estructura drawn as a table (T#73) reached staging because the pass compared code with the mockup
// and nobody looked at the app. The app is signed in with the local fake identity provider.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

export const SIZES = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 390, height: 844 },
}
export const THEMES = ['light', 'dark']
// The prototype keeps one file per size: Structure.dc.html, Structure.tablet.dc.html, Structure.phone.dc.html.
const VARIANT = { desktop: null, tablet: 'tablet', mobile: 'phone' }
// The fake identity provider's valid code (e2e/support/acceptance-support.ts) and a seeded owner of
// three companies (packages/db/seed/global/0002-companies.sql).
const FAKE_CODE = '424242'
export const SEEDED_EMAIL = 'linked@example.com'
export const NAME = /^[a-z0-9][a-z0-9-]*$/

// A page's address with no query nor fragment: the key of the variants probed.
const bare = (url) => {
  const page = new URL(url)
  page.search = ''
  page.hash = ''
  return page.href
}

/** The mockup's file for a size, when the prototype has one (`hasPage`); else the page given. */
export function mockupUrl(page, { size, theme, hasPage }) {
  const url = new URL(page)
  const variant = VARIANT[size]
  if (variant && url.pathname.endsWith('.dc.html')) {
    const candidate = new URL(url)
    candidate.pathname = url.pathname.replace(/\.dc\.html$/, `.${variant}.dc.html`)
    if (hasPage(bare(candidate))) url.pathname = candidate.pathname
  }
  // ?theme= fixes the prototype's theme (prototype/screens/shared/themes.js).
  url.searchParams.set('theme', theme)
  return url.href
}

/** Every screenshot to take in `dir`: each size and theme, the app's and the prototype's. */
export function shotPlan({ dir, name, app, mockup, hasPage }) {
  if (!NAME.test(name ?? ''))
    throw new Error(`--name takes <screen>-<state> in lower case with hyphens, not "${name}".`)
  return Object.entries(SIZES).flatMap(([size, viewport]) =>
    THEMES.flatMap((theme) => [
      { side: 'app', size, theme, viewport, url: new URL(app).href },
      // A screen with no mockup (a small adjustment) still gets the app's screenshots.
      ...(mockup
        ? [
            {
              side: 'prototype',
              size,
              theme,
              viewport,
              url: mockupUrl(mockup, { size, theme, hasPage }),
            },
          ]
        : []),
    ]).map((shot) => ({
      ...shot,
      file: join(dir, `${name}-${shot.size}-${shot.theme}-${shot.side}.png`),
    })),
  )
}

// Signed in through the app's own /login with the fake provider, once; its session is reused.
async function signIn(page, { app, email }) {
  await page.goto(new URL('/login', app).href)
  await page.getByRole('textbox').fill(email)
  await page.getByRole('button', { name: 'Continuar', exact: true }).click()
  await page.getByText(email).waitFor()
  await page.getByRole('textbox').fill(FAKE_CODE)
  await page.getByRole('textbox').press('Enter')
  await page.waitForURL((url) => !url.pathname.startsWith('/login'))
}

/** A screenshot of the sign-in page is no screenshot of the screen: refused, never kept. */
export function assertScreen(shot, url) {
  if (shot.side === 'app' && new URL(url).pathname.startsWith('/login'))
    throw new Error(
      `The app showed its sign-in page instead of ${shot.url}: does the database have the seed (--fresh-data), and is --email a seeded user?`,
    )
}

async function exists(url) {
  try {
    return (await fetch(url, { method: 'HEAD' })).ok
  } catch {
    return false
  }
}

/** Takes the screenshots with Playwright and gives their files. */
export async function takeShots({ dir, name, app, mockup, email = SEEDED_EMAIL }) {
  if (mockup && !(await exists(bare(mockup))))
    throw new Error(
      `The mockup ${mockup} does not answer: serve the prototype with pnpm prototype.`,
    )
  // The variants are probed before the plan, which is synchronous.
  const known = new Map()
  for (const size of mockup ? Object.keys(SIZES) : []) {
    const probe = bare(mockupUrl(mockup, { size, theme: 'light', hasPage: () => true }))
    known.set(probe, await exists(probe))
  }
  const plan = shotPlan({ dir, name, app, mockup, hasPage: (href) => known.get(href) ?? false })
  mkdirSync(dir, { recursive: true })
  const { chromium } = await import('@playwright/test')
  const browser = await chromium.launch()
  try {
    const login = await browser.newContext({ locale: 'es-ES' })
    await signIn(await login.newPage(), { app, email })
    const storageState = await login.storageState()
    await login.close()
    for (const shot of plan) {
      const context = await browser.newContext({
        locale: 'es-ES',
        viewport: shot.viewport,
        colorScheme: shot.theme,
        ...(shot.side === 'app' ? { storageState } : {}),
      })
      const page = await context.newPage()
      await page.goto(shot.url, { waitUntil: 'networkidle' })
      assertScreen(shot, page.url())
      await page.screenshot({ path: shot.file, fullPage: true })
      await context.close()
    }
  } finally {
    await browser.close()
  }
  return plan.map((shot) => shot.file)
}
