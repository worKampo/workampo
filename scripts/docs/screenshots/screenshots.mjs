// `pnpm docs:screenshots [<guide>…]`: the captures of the help's guides, in each language, light and dark, taken
// from the agent's server and left beside the guide that shows them (docs/procedures/help-article.md).
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { SERVERS } from '../../dev/dev.mjs'
import { signIn } from '../../dev/screens/screens.mjs'

const GUIDES = join('apps', 'marketing', 'src', 'content', 'docs')
const THEMES = ['light', 'dark']
// Wide enough for the table of a computer, and still readable at the width of a guide's text.
const VIEWPORT = { width: 1120, height: 900 }

// The menu beside the screen is left out, and so must be its shadow.
const NO_SHADOWS = 'body * { box-shadow: none !important }'

const TREES = {
  es: { company: 'Mi empresa', north: 'Sede Norte', south: 'Sede Sur', site: 'Sede' },
  en: { company: 'My company', north: 'North Site', south: 'South Site', site: 'Site' },
  ca: { company: 'La meva empresa', north: 'Seu Nord', south: 'Seu Sud', site: 'Seu' },
}
const STORES = {
  es: { north: 'Almacén Norte', south: 'Almacén Sur', kind: 'Almacén' },
  en: { north: 'North Warehouse', south: 'South Warehouse', kind: 'Warehouse' },
  ca: { north: 'Magatzem Nord', south: 'Magatzem Sud', kind: 'Magatzem' },
}

/** What each guide shows: makes its data as the person would, and gives the screen, and how much of it is worth showing. */
const SCENES = {
  structure: async ({ post, language }) => {
    const tree = TREES[language]
    const stores = STORES[language]
    const slug = `guide-${crypto.randomUUID().slice(0, 8)}`
    const company = await post('/api/companies', {
      name: tree.company,
      slug,
      defaultLanguage: language,
      userName: 'Ana',
    })
    const unit = (data) => post(`/api/t/${slug}/units`, data)
    for (const side of ['north', 'south']) {
      const site = await unit({ parentId: company.id, name: tree[side], kind: tree.site })
      await unit({ parentId: site.id, name: stores[side], kind: stores.kind })
    }
    return { path: `/c/${slug}/structure`, height: 460 }
  },
}

export function chosenGuides(asked) {
  const unknown = asked.filter((guide) => !Object.hasOwn(SCENES, guide))
  if (unknown.length)
    throw new Error(
      `No sé qué enseñar en ${unknown.join(', ')}: añade su escena en screenshots.mjs. Hay: ${Object.keys(SCENES).join(', ')}.`,
    )
  return asked.length ? asked : Object.keys(SCENES)
}

export const shotFile = ({ language, guide, theme }) =>
  join(GUIDES, language, `${guide}-${theme}.png`)

// From the page itself: only the browser knows that agent.localhost is this computer.
async function send(page, { method, path, data }) {
  const { ok, status, text } = await page.evaluate(
    async (asked) => {
      const response = await fetch(asked.path, {
        method: asked.method,
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify(asked.data),
      })
      return { ok: response.ok, status: response.status, text: await response.text() }
    },
    { method, path, data },
  )
  if (!ok) throw new Error(`${path} contesta ${status}: ${text}`)
  return JSON.parse(text)
}

async function takeShots({ app, guides }) {
  const { chromium } = await import('@playwright/test')
  const browser = await chromium.launch()
  try {
    // Signing in reads the page in Spanish; each capture is then in the language given to the account.
    const context = await browser.newContext({
      baseURL: app,
      locale: 'es-ES',
      viewport: VIEWPORT,
      deviceScaleFactor: 2,
      reducedMotion: 'reduce',
      // The app's policy would refuse the style that takes the shadows away.
      bypassCSP: true,
    })
    const page = await context.newPage()
    await signIn(page, { app, email: `guide-${crypto.randomUUID()}@example.com` })
    const post = (path, data) => send(page, { method: 'POST', path, data })
    for (const language of Object.keys(TREES)) {
      for (const guide of guides) {
        const { path, height } = await SCENES[guide]({ post, language })
        await send(page, { method: 'PATCH', path: '/api/me', data: { language } })
        for (const theme of THEMES) {
          await page.emulateMedia({ colorScheme: theme })
          await page.goto(path, { waitUntil: 'networkidle' })
          const file = shotFile({ language, guide, theme })
          const { x, y, width } = await page.locator('main').boundingBox()
          await page.screenshot({
            path: file,
            animations: 'disabled',
            style: NO_SHADOWS,
            clip: { x, y, width, height },
          })
          console.log(file)
        }
      }
    }
  } finally {
    await browser.close()
  }
}

if (import.meta.main)
  try {
    const { positionals } = parseArgs({ allowPositionals: true })
    const { host, port } = SERVERS.agent
    await takeShots({ app: `http://${host}:${port}/`, guides: chosenGuides(positionals) })
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
