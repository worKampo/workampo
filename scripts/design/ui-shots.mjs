// `pnpm ui:shots`: screenshots of a screen of the local app and of its mockup in the `prototype`, at
// desktop, tablet and mobile, in light and dark, for the comparison with the prototype and the
// reviewer's `ui` pass (docs/procedures/verify-package.md). Note 618: the tooltips of N#587 and the
// Estructura drawn as a table (T#73) reached staging because the pass compared code with the mockup
// and nobody looked at the app. The app is signed in with the local fake identity provider.
//   pnpm ui:shots <ticket> --name <screen-state> --app <app url> [--mockup <prototype page url>] [--email <e>]
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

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
const SEEDED_EMAIL = 'linked@example.com'

export const shotsDir = (number) => join(tmpdir(), `workampo-prototype-${number}`)

/** The mockup's file for a size, when the prototype has one (`hasPage`); else the page given. */
export function mockupUrl(page, { size, theme, hasPage }) {
  const url = new URL(page)
  const variant = VARIANT[size]
  if (variant && url.pathname.endsWith('.dc.html')) {
    const candidate = new URL(url)
    candidate.pathname = url.pathname.replace(/\.dc\.html$/, `.${variant}.dc.html`)
    if (hasPage(candidate.href)) url.pathname = candidate.pathname
  }
  // ?theme= fixes the prototype's theme (prototype/screens/shared/themes.js).
  url.searchParams.set('theme', theme)
  return url.href
}

/** Every screenshot to take: each size and theme, the app's and the prototype's, named for the package. */
export function shotPlan({ number, name, app, mockup, hasPage }) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name ?? ''))
    throw new Error(`--name takes <screen>-<state> in lower case with hyphens, not "${name}".`)
  const dir = shotsDir(number)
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

export function parseShotArgs(argv) {
  const [ticket, ...rest] = argv
  const number = Number(String(ticket ?? '').replace(/^#/, ''))
  if (!Number.isInteger(number) || number <= 0)
    throw new Error(
      'Usage: pnpm ui:shots <ticket> --name <screen-state> --app <url> --mockup <url>',
    )
  const options = { number, email: SEEDED_EMAIL }
  for (let i = 0; i < rest.length; i += 2) {
    const key = { '--name': 'name', '--app': 'app', '--mockup': 'mockup', '--email': 'email' }[
      rest[i]
    ]
    if (!key || rest[i + 1] === undefined) throw new Error(`ui:shots does not take "${rest[i]}".`)
    options[key] = rest[i + 1]
  }
  for (const key of ['name', 'app']) if (!options[key]) throw new Error(`ui:shots needs --${key}.`)
  return options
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
      `The app showed its sign-in page instead of ${shot.url}: is the local app up, with the seed (pnpm work run --fresh-data), and is --email a seeded user?`,
    )
}

async function exists(url) {
  try {
    return (await fetch(url, { method: 'HEAD' })).ok
  } catch {
    return false
  }
}

async function main(argv) {
  const options = parseShotArgs(argv)
  const { chromium } = await import('@playwright/test')
  // The variants are probed before the plan, which is synchronous.
  const known = new Map()
  for (const [size] of options.mockup ? Object.entries(SIZES) : []) {
    const probe = mockupUrl(options.mockup, { size, theme: 'light', hasPage: () => true })
    const page = new URL(probe)
    page.search = ''
    known.set(page.href, await exists(page.href))
  }
  const plan = shotPlan({
    ...options,
    hasPage: (href) => known.get(href) ?? false,
  })
  mkdirSync(shotsDir(options.number), { recursive: true })
  const browser = await chromium.launch()
  try {
    const login = await browser.newContext({ locale: 'es-ES' })
    await signIn(await login.newPage(), options)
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
      console.log(shot.file)
    }
  } finally {
    await browser.close()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
