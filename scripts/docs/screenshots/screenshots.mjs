// `pnpm docs:screenshots [<guide>…]`: the captures of the help's guides, in each language, light and dark, taken
// from the agent's server and left beside the guide that shows them (docs/procedures/help-article.md).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { parse } from 'yaml'
import { SERVERS } from '../../dev/dev.mjs'
import { signIn } from '../../dev/screens/screens.mjs'
import { busyCompany, OWNER, PEOPLE, SCENES, TREES, WITH_COMPANIES } from './screenshots.scenes.mjs'

const GUIDES = join('apps', 'marketing', 'src', 'content', 'docs')
const THEMES = ['light', 'dark']
// Wide enough for the table of a computer, and still readable at the width of a guide's text.
const VIEWPORT = { width: 1120, height: 900 }

// The menu beside the screen is left out, and so must be its shadow.
const NO_SHADOWS = 'body * { box-shadow: none !important }'

export function chosenGuides(asked) {
  const unknown = asked.filter((guide) => !Object.hasOwn(SCENES, guide))
  if (unknown.length)
    throw new Error(
      `No sé qué enseñar en ${unknown.join(', ')}: añade su escena en screenshots.scenes.mjs. Hay: ${Object.keys(SCENES).join(', ')}.`,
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
        ...(asked.data && { body: JSON.stringify(asked.data) }),
      })
      return { ok: response.ok, status: response.status, text: await response.text() }
    },
    { method, path, data },
  )
  if (!ok) throw new Error(`${path} contesta ${status}: ${text}`)
  return text ? JSON.parse(text) : undefined
}

const clientOf = (page) => ({
  get: (path) => send(page, { method: 'GET', path }),
  post: (path, data) => send(page, { method: 'POST', path, data }),
  patch: (path, data) => send(page, { method: 'PATCH', path, data }),
})

// The address on screen is this server's, with a made-up code: a guide shows it as a company's is in production.
async function showAddress(page, slug) {
  const { environments } = parse(readFileSync('project.yaml', 'utf8'))
  const shown = `${new URL(environments.prod.url).host}/c/${slug}`
  await page.evaluate((shown) => {
    const [company] = location.pathname.match(/^\/c\/[^/]+/)
    const own = `${location.host}${company}`
    const texts = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT)
    while (texts.nextNode()) texts.currentNode.data = texts.currentNode.data.replaceAll(own, shown)
  }, shown)
}

async function takeShots({ app, guides }) {
  const { chromium } = await import('@playwright/test')
  const browser = await chromium.launch()
  // Each person in their own window. Signing in reads the page in Spanish.
  const open = async (locale = 'es-ES') => {
    const context = await browser.newContext({
      baseURL: app,
      locale,
      viewport: VIEWPORT,
      deviceScaleFactor: 2,
      reducedMotion: 'reduce',
      // The app's policy would refuse the style that takes the shadows away.
      bypassCSP: true,
    })
    return context.newPage()
  }
  const enter = async ({ email, name }) => {
    const page = await open()
    await signIn(page, { app, email })
    await clientOf(page).patch('/api/me', { name })
    return page
  }
  try {
    const page = await enter(OWNER)
    const owner = clientOf(page)
    // Only the scenes of a company at work need them, and signing in has its limits.
    let people
    const signedInPeople = async () => {
      const entries = Object.entries(PEOPLE).map(async ([key, person]) => [
        key,
        clientOf(await enter(person)),
      ])
      return Object.fromEntries(await Promise.all(entries))
    }
    let ofCompanies
    const withCompanies = async () => {
      ofCompanies ??= await enter(WITH_COMPANIES)
      return { page: ofCompanies, person: clientOf(ofCompanies) }
    }
    for (const language of Object.keys(TREES)) {
      let company
      const busy = async () => {
        people ??= await signedInPeople()
        company ??= await busyCompany({ owner, people, language })
        return company
      }
      // The account's language is the one of its screens; without an account, the browser's.
      await owner.patch('/api/me', { language })
      const guest = await open(language)
      for (const guide of guides) {
        const shot = await SCENES[guide]({ owner, busy, withCompanies, language })
        const { path, height, top = 0, width: windowWidth = VIEWPORT.width } = shot
        const screen = shot.page ?? (shot.guest ? guest : page)
        await screen.setViewportSize({ ...VIEWPORT, width: windowWidth })
        for (const theme of THEMES) {
          await screen.emulateMedia({ colorScheme: theme })
          await screen.goto(path, { waitUntil: 'networkidle' })
          if (shot.address) await showAddress(screen, shot.address)
          const file = shotFile({ language, guide, theme })
          const { x, y, width } = await screen.locator('main').boundingBox()
          await screen.screenshot({
            path: file,
            animations: 'disabled',
            style: NO_SHADOWS,
            clip: { x, y: y + top, width, height },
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
