// `pnpm screens`: a screen of the agent's server beside its mockup, at desktop, tablet and phone, in
// light and dark. The app is signed in with the local fake identity provider.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { SERVERS } from '../dev.mjs'

const USAGE = `Uso: pnpm screens <ticket> <pantalla-estado> <ruta en la app> [<ruta en el prototipo>] [--email <correo de prueba>]
Por ejemplo: pnpm screens 412 invitacion-caducada c/northwind/team screens/app/Members.dc.html
Antes: pnpm dev --agent y, si hay prototipo, pnpm prototype`
const PROTOTYPE = 'http://localhost:8770/'

const SIZES = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 390, height: 844 },
}
const THEMES = ['light', 'dark']
// The prototype keeps one file per size: Structure.dc.html, Structure.tablet.dc.html, Structure.phone.dc.html.
const VARIANT = { desktop: null, tablet: 'tablet', mobile: 'phone' }
// The fake identity provider's valid code (e2e/support/acceptance-support.ts) and a seeded owner of
// three companies (packages/db/seed/global/0002-companies.sql).
const FAKE_CODE = '424242'
const SEEDED_EMAIL = 'linked@example.com'
const NAME = /^[a-z0-9][a-z0-9-]*$/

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
    throw new Error(`El nombre va en minúsculas y con guiones, no «${name}».`)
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

/** Signed in through the app's own /login with the fake provider, once; its session is reused. */
export async function signIn(page, { app, email }) {
  await page.goto(new URL('/login', app).href)
  await page.getByRole('textbox').fill(email)
  await page.getByRole('button', { name: 'Continuar', exact: true }).click()
  await page.getByText(email).waitFor()
  await page.getByRole('textbox').fill(FAKE_CODE)
  await page.getByRole('textbox').press('Enter')
  await page.waitForURL((url) => !url.pathname.startsWith('/login'))
}

/** A screenshot of the sign-in page is no screenshot of the screen: refused, never kept. */
function assertScreen(shot, url) {
  if (shot.side === 'app' && new URL(url).pathname.startsWith('/login'))
    throw new Error(
      `La app pide entrar en vez de enseñar ${shot.url}: ¿ese correo está en los datos de prueba?`,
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
async function takeShots({ dir, name, app, mockup, email = SEEDED_EMAIL }) {
  if (mockup && !(await exists(bare(mockup))))
    throw new Error(`El prototipo no contesta en ${mockup}: levántalo con pnpm prototype.`)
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

async function main() {
  const { values, positionals } = parseArgs({
    options: { email: { type: 'string' } },
    allowPositionals: true,
  })
  const [number, name, path, mockup] = positionals
  if (!(/^\d+$/.test(number ?? '') && path)) throw new Error(USAGE)
  // Git Bash turns /c/northwind into a path of the disk.
  if (/^[a-z]:/i.test(path)) throw new Error(`La ruta va sin la primera barra.\n${USAGE}`)
  const { host, port } = SERVERS.agent
  const files = await takeShots({
    ...values,
    dir: join('.work', number, 'screens'),
    name,
    app: new URL(path, `http://${host}:${port}/`).href,
    mockup: mockup && new URL(mockup, PROTOTYPE).href,
  })
  console.log(files.join('\n'))
}

if (import.meta.main)
  await main().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
