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

// The unit that is made and then renamed, so that the history has more than people.
const THIRD_SITE = {
  es: { before: 'Sede Este', after: 'Sede Centro' },
  en: { before: 'East Site', after: 'Central Site' },
  ca: { before: 'Seu Est', after: 'Seu Centre' },
}
// Invented people, the same in every language and every time: their emails are seen in the list.
const OWNER = { email: 'ana@northwind.example', name: 'Ana Rius' }
const PEOPLE = {
  marta: { email: 'marta@northwind.example', name: 'Marta Vidal' },
  jordi: { email: 'jordi@northwind.example', name: 'Jordi Prats' },
  eva: { email: 'eva@northwind.example', name: 'Eva Soler' },
}
const PENDING = 'nora@northwind.example'

async function newCompany({ owner, language }) {
  const slug = `guide-${crypto.randomUUID().slice(0, 8)}`
  const { id } = await owner.post('/api/companies', {
    name: TREES[language].company,
    slug,
    defaultLanguage: language,
    userName: OWNER.name,
  })
  return { id, slug }
}

/** A company at work: three people who accepted, one who has not yet, and changes made by two of them. */
async function busyCompany({ owner, people, language }) {
  const tree = TREES[language]
  const { id: companyId, slug } = await newCompany({ owner, language })
  const api = `/api/t/${slug}`
  const site = (by, name) => by.post(`${api}/units`, { parentId: companyId, name, kind: tree.site })
  const north = await site(owner, tree.north)
  const south = await site(owner, tree.south)
  const invite = async (email, access) => {
    const { items } = await owner.post(`${api}/invitations`, { items: [{ email, ...access }] })
    const { link } = await owner.get(`${api}/invitations/${items[0].id}`)
    return new URL(link).pathname
  }
  const join = async (key, access) => {
    const invitation = await invite(PEOPLE[key].email, access)
    await people[key].post('/api/invitations/accept', { token: invitation.split('/').at(-1) })
  }
  await join('marta', { roleKey: 'admin', unitId: companyId })
  await join('jordi', { roleKey: 'member', unitId: north.id })
  await join('eva', { roleKey: 'viewer', unitId: south.id })
  const invitation = await invite(PENDING, { roleKey: 'member', unitId: south.id })

  const { marta, jordi } = people
  const { id: jordiId } = await jordi.get('/api/me')
  await marta.post(`${api}/people/${jordiId}/accesses`, { unitId: south.id, roleKey: 'viewer' })
  const third = await site(marta, THIRD_SITE[language].before)
  await marta.patch(`${api}/units/${third.id}`, { name: THIRD_SITE[language].after })
  return { slug, invitation }
}

/**
 * What each guide shows: makes its data as the person would, and gives the screen, and how much of it is worth showing
 * (`height`, from `top`; `width`, of the window). `busy` is the language's company at work, the same for every guide;
 * `guest`, a screen seen without signing in.
 */
const SCENES = {
  // A card alone in the middle of the page: narrower, so that it is not tiny in the guide, and without the empty top.
  invitation: async ({ busy }) => ({
    path: (await busy()).invitation,
    guest: true,
    width: 720,
    top: 155,
    height: 445,
  }),
  team: async ({ busy }) => ({ path: `/c/${(await busy()).slug}/team`, height: 482 }),
  roles: async ({ busy }) => ({ path: `/c/${(await busy()).slug}/roles`, height: 545 }),
  structure: async ({ owner, language }) => {
    const tree = TREES[language]
    const stores = STORES[language]
    const { id, slug } = await newCompany({ owner, language })
    const unit = (data) => owner.post(`/api/t/${slug}/units`, data)
    for (const side of ['north', 'south']) {
      const site = await unit({ parentId: id, name: tree[side], kind: tree.site })
      await unit({ parentId: site.id, name: stores[side], kind: stores.kind })
    }
    return { path: `/c/${slug}/structure`, height: 460 }
  },
  // Wide enough for its last column, «Dónde».
  history: async ({ busy }) => ({
    path: `/c/${(await busy()).slug}/history`,
    width: 1320,
    height: 556,
  }),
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
        ...(asked.data && { body: JSON.stringify(asked.data) }),
      })
      return { ok: response.ok, status: response.status, text: await response.text() }
    },
    { method, path, data },
  )
  if (!ok) throw new Error(`${path} contesta ${status}: ${text}`)
  return JSON.parse(text)
}

const clientOf = (page) => ({
  get: (path) => send(page, { method: 'GET', path }),
  post: (path, data) => send(page, { method: 'POST', path, data }),
  patch: (path, data) => send(page, { method: 'PATCH', path, data }),
})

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
        const shot = await SCENES[guide]({ owner, busy, language })
        const { path, height, top = 0, width: windowWidth = VIEWPORT.width } = shot
        const screen = shot.guest ? guest : page
        await screen.setViewportSize({ ...VIEWPORT, width: windowWidth })
        for (const theme of THEMES) {
          await screen.emulateMedia({ colorScheme: theme })
          await screen.goto(path, { waitUntil: 'networkidle' })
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
