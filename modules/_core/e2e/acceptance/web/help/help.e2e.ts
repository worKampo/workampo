import { expect, type Page, test } from '@playwright/test'
import { newEmail, signInWithCode } from '../../../../../../e2e/support/acceptance-support'

// Tickets #438 and #673: the help at /docs, its shared frame, its guides and the ways into it.
test.use({ locale: 'es-ES' })

const SUPPORT = 'soporte@workampo.example'
const THEME_KEY = 'workampo:theme'
const TEXTS = {
  es: { title: 'Ayuda', bo: 'Ayuda del backoffice', support: 'Escribir a soporte' },
  en: { title: 'Help', bo: 'Backoffice help', support: 'Write to support' },
  ca: { title: 'Ajuda', bo: 'Ajuda del backoffice', support: 'Escriu a suport' },
} as const
const GUIDE = {
  es: 'Unidades: la estructura de tu empresa',
  ca: 'Unitats: l’estructura de la teva empresa',
} as const
// Every published guide, in the order they are read.
const GUIDES = [
  'Entrar con una invitación',
  'Equipo: las personas de tu empresa',
  'Roles: qué puede hacer cada uno',
  GUIDE.es,
  'Historial de la empresa',
]
const TOPICS = ['Empezar', 'Equipo y roles', 'Tu empresa', 'Tu cuenta y tus datos']
const LANGUAGES = ['es', 'en', 'ca'] as const

const pathOf = (page: Page) => new URL(page.url()).pathname
const title = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name, exact: true })
// The help's own header, at the top of the page.
const headerLink = (page: Page, name: string) =>
  page.locator('header').getByRole('link', { name, exact: true })

async function expectHelpIn(page: Page, language: keyof typeof TEXTS) {
  await expect(page.locator('html')).toHaveAttribute('lang', language)
  await expect(title(page, TEXTS[language].title)).toBeVisible()
  await expect(page.getByRole('link', { name: TEXTS[language].support })).toHaveAttribute(
    'href',
    `mailto:${SUPPORT}`,
  )
}

// Every link of the page leads to a page of ours that exists.
async function expectPublishedLinks(page: Page) {
  const hrefs = await page
    .locator('a[href]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''))
  for (const href of new Set(hrefs)) {
    if (href.startsWith('mailto:') || href.startsWith('#')) continue
    const url = new URL(href, page.url())
    expect(url.origin).toBe(new URL(page.url()).origin)
    expect((await page.request.get(url.href)).status(), href).toBe(200)
  }
}

// A signed-in person, named E2E, with a company, standing on its Estructura.
async function openStructure(page: Page) {
  await signInWithCode(page, newEmail())
  const slug = `e2e-help-${crypto.randomUUID().slice(0, 8)}`
  const created = await page.request.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { name: 'Northwind Logistics', slug, defaultLanguage: 'es', userName: 'E2E' },
  })
  expect(created.status()).toBe(201)
  await page.goto(`/c/${slug}/structure`)
  await expect(title(page, 'Estructura')).toBeVisible()
}

async function chooseInUserMenu(page: Page, option: string) {
  await page.getByRole('button', { name: /E2E/ }).click()
  await page.getByRole('menuitemradio', { name: option }).click()
  await expect(page.getByRole('menuitemradio', { name: option })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await page.keyboard.press('Escape')
}

// Presses the «?» and returns the tab it opens.
async function pressHelp(page: Page, name: string) {
  const [tab] = await Promise.all([
    page.waitForEvent('popup'),
    page.getByRole('link', { name, exact: true }).click(),
  ])
  await tab.waitForLoadState()

  return tab
}

test.describe('in Catalan', () => {
  test.use({ locale: 'ca-ES' })

  test('@id:public-site-438-1 /docs shows the help’s home in Catalan, with the support contact', async ({
    page,
  }) => {
    const response = await page.goto('/docs')

    expect(response?.status()).toBe(200)
    expect(response?.request().redirectedFrom()).toBeNull()
    expect(pathOf(page)).toBe('/docs')
    await expectHelpIn(page, 'ca')
  })
})

test('@id:public-site-438-1 the home has the four topics, the frame’s header and links only to published pages', async ({
  page,
}) => {
  await page.goto('/docs')
  await expectHelpIn(page, 'es')

  for (const name of TOPICS)
    await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible()
  await expect(headerLink(page, 'worKampo')).toHaveAttribute('href', '/es/')
  await expect(headerLink(page, 'Ayuda')).toHaveAttribute('aria-current', 'page')
  await expect(headerLink(page, 'Contacto')).toBeVisible()
  await expect(headerLink(page, 'Entrar')).toHaveAttribute('href', '/login?lang=es')
  // The language is the only choice of the page: there is no theme switch.
  await expect(page.getByRole('combobox')).toHaveCount(1)

  await expectPublishedLinks(page)
})

test('@id:public-site-673-4 the home and the index of a guide link only to published guides', async ({
  page,
}) => {
  await page.goto('/docs')
  await expectPublishedLinks(page)
  const guides = page.locator('main section').getByRole('listitem').getByRole('link')
  await expect(guides).toHaveText(GUIDES)

  await guides.filter({ hasText: GUIDE.es }).click()

  await expect(page).toHaveURL((url) => url.pathname === '/es/docs/structure/')
  await expect(title(page, GUIDE.es)).toBeVisible()
  // The whole index: a link to a guide that does not exist is sent to the home, which answers 200.
  const index = page.getByRole('navigation', { name: 'Guías', exact: true }).getByRole('link')
  await expect(index).toHaveText(GUIDES)
  const current = index.filter({ hasText: GUIDE.es })
  await expect(current).toHaveAttribute('href', '/es/docs/structure/')
  await expect(current).toHaveAttribute('aria-current', 'page')
  await expectPublishedLinks(page)
})

test('@id:public-site-438-1 the language of the header leads to each fixed address', async ({
  page,
}) => {
  await page.goto('/docs')
  const select = page.locator('header').getByRole('combobox', { name: /idioma|language/i })

  for (const [option, language] of [
    ['Català', 'ca'],
    ['English', 'en'],
    ['Español', 'es'],
  ] as const) {
    await select.selectOption({ label: option })

    await expect(page).toHaveURL((url) => url.pathname === `/${language}/docs/`)
    await expectHelpIn(page, language)
  }
})

test('@id:public-site-673-1 the language of the header keeps the guide the «?» opened', async ({
  page,
}) => {
  // The address the «?» opens: no language, and no slash at the end.
  await page.goto('/docs/structure')

  await page.locator('header').getByRole('combobox').selectOption({ label: 'Català' })

  await expect(page).toHaveURL((url) => url.pathname === '/ca/docs/structure/')
  await expect(title(page, GUIDE.ca)).toBeVisible()
})

test('@id:public-site-673-2 a key of Estructura with no guide of its own leads to the one of Estructura', async ({
  page,
}) => {
  await page.goto('/docs/structure/unit#move')

  await expect(page).toHaveURL((url) => `${url.pathname}${url.hash}` === '/docs/structure#move')
  await expect(title(page, GUIDE.es)).toBeVisible()
})

test('@id:public-site-438-2 @id:public-site-673-3 a key with no guide leads to the help’s home in my language', async ({
  page,
}) => {
  for (const path of ['/docs/home/member', '/docs/home']) {
    const response = await page.goto(path)

    expect(response?.status(), path).toBe(200)
    expect(pathOf(page), path).toBe('/docs')
    await expectHelpIn(page, 'es')
  }
})

test('@id:public-site-438-3 any key of the backoffice leads to /docs/bo', async ({ page }) => {
  for (const path of ['/docs/bo/companies', '/docs/bo/users/detail', '/docs/bo']) {
    const response = await page.goto(path)

    expect(response?.status(), path).toBe(200)
    expect(pathOf(page), path).toBe('/docs/bo')
    await expect(title(page, TEXTS.es.bo)).toBeVisible()
  }

  for (const language of LANGUAGES) {
    const response = await page.goto(`/${language}/docs/bo/`)

    expect(response?.status(), language).toBe(200)
    await expect(page.locator('html')).toHaveAttribute('lang', language)
    await expect(title(page, TEXTS[language].bo)).toBeVisible()
  }
})

test('@id:public-site-438-4 a key that is the URL of another domain leads to the help’s home', async ({
  page,
}) => {
  const outside: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).hostname.endsWith('evil.example')) outside.push(request.url())
  })

  for (const key of [
    'https://evil.example/login',
    '/evil.example',
    '%2F%2Fevil.example',
    '%5C%5Cevil.example',
    'home?next=https://evil.example',
  ]) {
    const sent = await page.request.get(`/docs/${key}`, { maxRedirects: 0 })
    expect(sent.status(), key).toBe(302)
    expect(sent.headers().location, key).toBe('/docs')

    await page.goto(`/docs/${key}`)

    expect(pathOf(page), key).toBe('/docs')
    await expectHelpIn(page, 'es')
  }
  expect(outside).toEqual([])
})

test('@id:public-site-438-5 @id:public-site-673-1 the «?» of Estructura opens its guide in another tab', async ({
  page,
}) => {
  await openStructure(page)
  const before = page.url()

  const tab = await pressHelp(page, 'Ayuda sobre esta página (se abre en otra pestaña)')

  expect(pathOf(tab)).toBe('/docs/structure')
  await expect(tab.locator('html')).toHaveAttribute('lang', 'es')
  await expect(title(tab, GUIDE.es)).toBeVisible()
  expect(page.url()).toBe(before)
})

test('@id:public-site-438-5 @id:public-site-673-1 with my account in Catalan and a Spanish browser, the «?» opens it in Catalan', async ({
  page,
}) => {
  await openStructure(page)
  await chooseInUserMenu(page, 'Català')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ca')

  const tab = await pressHelp(page, 'Ajuda sobre aquesta pàgina (s’obre en una altra pestanya)')

  expect(pathOf(tab)).toBe('/docs/structure')
  await expect(tab.locator('html')).toHaveAttribute('lang', 'ca')
  await expect(title(tab, GUIDE.ca)).toBeVisible()
})

test('@id:public-site-779-1 the «?» of Equipo and of Historial opens their guides in Catalan, and the one of a panel its section', async ({
  page,
}) => {
  await openStructure(page)
  await chooseInUserMenu(page, 'Català')
  const slug = pathOf(page).split('/')[2]
  const ofPage = 'Ajuda sobre aquesta pàgina (s’obre en una altra pestanya)'

  for (const [key, name] of [
    ['team', 'Equip: les persones de la teva empresa'],
    ['history', 'Historial de l’empresa'],
  ] as const) {
    await page.goto(`/c/${slug}/${key}`)
    const tab = await pressHelp(page, ofPage)

    expect(pathOf(tab)).toBe(`/docs/${key}`)
    await expect(title(tab, name)).toBeVisible()
    await tab.close()
  }

  await page.goto(`/c/${slug}/team?panel=invite`)
  const tab = await pressHelp(page, 'Ajuda sobre aquest tauler (s’obre en una altra pestanya)')

  expect(new URL(tab.url()).hash).toBe('#invite')
  await expect(tab.getByRole('heading', { level: 2, name: 'Convidar persones' })).toBeInViewport()
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('@id:public-site-779-2 the «?» of the tab of a role opens the guide of Roles', async ({
    page,
  }) => {
    await openStructure(page)
    await page.goto(`/c/${pathOf(page).split('/')[2]}/roles`)
    await expect(page.getByRole('radio', { name: 'Administrador' })).toBeChecked()

    const tab = await pressHelp(page, 'Ayuda sobre esta página (se abre en otra pestaña)')

    expect(pathOf(tab)).toBe('/docs/roles')
    await expect(title(tab, 'Roles: qué puede hacer cada uno')).toBeVisible()
  })
})

test('@id:public-site-779-4 «next» and «previous» go through every published guide, in the order of the home', async ({
  page,
}) => {
  const around = page.getByRole('article').getByRole('navigation').getByRole('link')
  await page.goto('/es/docs/invitation/')

  for (const [at, name] of GUIDES.entries()) {
    await expect(title(page, name)).toBeVisible()
    const beside = [GUIDES[at - 1], GUIDES[at + 1]].filter((guide) => guide !== undefined)
    await expect(around).toHaveCount(beside.length)
    for (const guide of beside) await expect(around.filter({ hasText: guide })).toBeVisible()
    if (at < GUIDES.length - 1) await around.last().click()
  }
})

// How light each of the first frames of the next pages is (0 black, 1 white).
async function sampleFirstFrames(page: Page) {
  await page.addInitScript(() => {
    const frames: number[] = []
    Object.assign(window, { frames_: frames })
    const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    // body's background, else html's, else the white canvas.
    const luminance = () => {
      for (const node of [document.body, document.documentElement]) {
        if (!context) break
        context.clearRect(0, 0, 1, 1)
        context.fillStyle = getComputedStyle(node).backgroundColor
        context.fillRect(0, 0, 1, 1)
        const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data
        if (a > 0) return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
      }

      return 1
    }
    const sample = () => {
      if (document.body) frames.push(luminance())
      if (frames.length < 20) requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
}

async function expectFromFirstPaint(page: Page, theme: 'dark' | 'light') {
  await page.waitForFunction(
    () => (window as Window & { frames_?: number[] }).frames_?.length === 20,
  )
  const frames = await page.evaluate(
    () => (window as Window & { frames_?: number[] }).frames_ ?? [],
  )
  for (const luminance of frames)
    if (theme === 'dark') expect(luminance).toBeLessThan(0.25)
    else expect(luminance).toBeGreaterThan(0.75)
  const html = page.locator('html')
  if (theme === 'dark') await expect(html).toHaveClass(/(^| )dark( |$)/)
  else await expect(html).not.toHaveClass(/(^| )dark( |$)/)
}

test('@id:public-site-438-6 with the dark theme chosen in the app, the help is dark from the first paint', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await openStructure(page)
  await chooseInUserMenu(page, 'Oscuro')
  await sampleFirstFrames(page)

  await page.goto('/docs')

  await expect(title(page, TEXTS.es.title)).toBeVisible()
  await expectFromFirstPaint(page, 'dark')
})

for (const [choice, system, shown] of [
  ['light', 'dark', 'light'],
  [null, 'dark', 'dark'],
  [null, 'light', 'light'],
  ['system', 'dark', 'dark'],
] as const)
  test(`@id:public-site-438-6 with ${choice ?? 'no'} choice in the app and a ${system} system, the help is ${shown}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: system })
    if (choice)
      await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [
        THEME_KEY,
        choice,
      ] as const)
    await sampleFirstFrames(page)

    await page.goto('/docs')

    await expect(title(page, TEXTS.es.title)).toBeVisible()
    await expectFromFirstPaint(page, shown)
  })

test('@id:public-site-438-7 «Ajuda» of the Catalan landing leads to the help in Catalan, and its logo back', async ({
  page,
}) => {
  for (const [language, name] of [
    ['es', 'Ayuda'],
    ['en', 'Help'],
  ] as const) {
    await page.goto(`/${language}/`)
    await expect(headerLink(page, name)).toHaveAttribute('href', `/${language}/docs/`)
  }
  await page.goto('/ca/')

  await headerLink(page, 'Ajuda').click()

  await expect(page).toHaveURL((url) => url.pathname === '/ca/docs/')
  await expectHelpIn(page, 'ca')

  await headerLink(page, 'worKampo').click()

  await expect(page).toHaveURL((url) => url.pathname === '/ca/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ca')
})
