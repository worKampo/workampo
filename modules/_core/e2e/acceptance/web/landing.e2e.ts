import { expect, type Page, test } from '@playwright/test'
import { expectHome, newEmail, signInWithCode } from '../../../../../e2e/support/acceptance-support'

test.use({ locale: 'es-ES' })

// Seed (packages/db/seed): linked@example.com is in Clínica Norte, Northwind and Sol Bakery.
const IN_THREE = 'linked@example.com'
const PAGES = ['/', '/es/', '/en/', '/ca/']
const CONTACT = 'hola@workampo.example'
const TITLES = {
  es: 'Tu ganado al día, sin papeles sueltos',
  en: 'Your herd up to date, no loose papers',
  ca: 'El teu ramat al dia, sense papers solts',
}
// The titles of the sections under the cover, in Spanish.
const SECTIONS = [
  'Con su número, lo sabes todo de ella',
  'Lo que le pasa, con su fecha',
  'Sabes dónde está cada una',
  'Cada uno entra a lo suyo',
  'El primer número lo pones tú',
  '¿Prefieres hablarlo antes?',
]

const title = (page: Page, name: string = TITLES.es) =>
  page.getByRole('heading', { level: 1, name, exact: true })
// The landing's own header, at the top of the page.
const signInLink = (page: Page) =>
  page.locator('header').getByRole('link', { name: 'Entrar', exact: true })
// The cover's is the first of the two: the other closes the page.
const createLink = (page: Page) =>
  page.getByRole('link', { name: 'Empieza gratis', exact: true }).first()
const languages = (page: Page) => page.locator('#languages')
const captures = (page: Page) =>
  page.locator('picture:has(source[media*="prefers-color-scheme"]) img')
const pathOf = (page: Page) => new URL(page.url()).pathname

// How light the page's background is (0 black, 1 white): body's, else html's, else the white canvas.
// A canvas reads a CSS colour written in any way.
function luminanceOf(colours: string[]) {
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('no 2d context')
  for (const colour of colours) {
    context.clearRect(0, 0, 1, 1)
    context.fillStyle = colour
    context.fillRect(0, 0, 1, 1)
    const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data
    if (a > 0) return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
  }

  return 1
}

const backgroundColours = (page: Page) =>
  page.evaluate(() =>
    [document.body, document.documentElement].map((node) => getComputedStyle(node).backgroundColor),
  )

async function expectDark(page: Page) {
  expect(await page.evaluate(luminanceOf, await backgroundColours(page))).toBeLessThan(0.25)
}

// Down to the end a screen at a time, so whatever loads or appears on the way does.
async function scrollToTheEnd(page: Page) {
  const step = page.viewportSize()?.height ?? 720
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  for (let done = 0; done <= height; done += step) {
    await page.mouse.wheel(0, step)
    await page.waitForTimeout(50)
  }
  await expect(page.locator('footer')).toBeInViewport()
}

test('@id:public-site-435-1 without a session, / shows the landing with «Entrar» in the header and «Empieza gratis» on the cover', async ({
  page,
}) => {
  const response = await page.goto('/')

  expect(response?.status()).toBe(200)
  expect(response?.request().redirectedFrom()).toBeNull()
  expect(response?.headers().vary?.toLowerCase()).toContain('accept-language')
  expect(pathOf(page)).toBe('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  await expect(title(page)).toBeVisible()
  await expect(
    page.getByText('La historia y el sitio de cada animal, a mano de todo el equipo.'),
  ).toBeVisible()
  await expect(signInLink(page)).toHaveAttribute('href', '/login?lang=es')
  await expect(createLink(page)).toHaveAttribute('href', '/login?lang=es')

  await createLink(page).click()

  await expect(page).toHaveURL(/\/login\?lang=es$/)
  await expect(page.getByRole('button', { name: 'Continuar', exact: true })).toBeVisible()
})

test('@id:public-site-794-1 «¿Hablamos?» on the cover goes down to the contact', async ({
  page,
}) => {
  await page.goto('/')
  const contact = page.getByRole('heading', { level: 2, name: '¿Prefieres hablarlo antes?' })
  await expect(contact).not.toBeInViewport()

  await page.getByRole('link', { name: '¿Hablamos?', exact: true }).click()

  await expect(contact).toBeInViewport()
})

test('@id:public-site-794-2 the pilot is told once, beside the button that closes the page', async ({
  page,
}) => {
  await page.goto('/')

  const pilot = page.getByText('Estamos en fase piloto. Sin tarjeta.')
  await expect(pilot).toHaveCount(1)
  await expect(
    page
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: 'El primer número lo pones tú' }) })
      .filter({ has: page.getByRole('link', { name: 'Empieza gratis', exact: true }) })
      .filter({ has: pilot }),
  ).toHaveCount(1)
})

test('@id:public-site-794-5 the camera of the cover tells whose the photo is, and the footer does not', async ({
  page,
}) => {
  await page.goto('/')
  const author = page.getByRole('link', { name: 'Vista Alegre baserria', exact: true })
  const licence = page.getByRole('link', { name: 'CC BY-SA 3.0', exact: true })
  await expect(author).toBeHidden()

  await page.getByRole('button', { name: 'Sobre la foto', exact: true }).click()

  await expect(author).toBeVisible()
  await expect(licence).toBeVisible()
  await expect(page.getByText('(retocada)')).toBeVisible()
  await expect(page.locator('footer')).not.toContainText('Foto')

  await page.keyboard.press('Escape')
  await expect(author).toBeHidden()
})

test('@id:public-site-794-6 on a phone 320 px wide nothing is cut and nothing scrolls sideways', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.emulateMedia({ reducedMotion: 'reduce' })

  for (const path of ['/es/', '/en/', '/ca/']) {
    await page.goto(path)
    await page.evaluate(() => document.fonts.ready)
    // The page clips what sticks out, so each text is measured too.
    const { width, cut } = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      cut: [...document.querySelectorAll('h1, h2, h2 span, p, a, button, li, svg text')]
        .filter((node) => !node.closest('.sr-only') && node.checkVisibility())
        .filter((node) => {
          const { left, right } = node.getBoundingClientRect()

          return left < 0 || right > innerWidth
        })
        .map((node) => node.outerHTML.slice(0, 120)),
    }))
    expect(width, path).toBe(320)
    expect(cut, path).toEqual([])
  }
})

test('@id:public-site-435-2 with a session, «Entrar» leads to my company without signing in again', async ({
  page,
}) => {
  await signInWithCode(page, newEmail())
  const slug = `e2e-landing-${crypto.randomUUID().slice(0, 8)}`
  const created = await page.request.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { name: `E2E ${slug}`, slug, defaultLanguage: 'es', userName: 'E2E' },
  })
  expect(created.status()).toBe(201)

  await page.goto('/')
  // The landing stays, with the same link: it does not ask about the session.
  await expect(title(page)).toBeVisible()
  await expect(signInLink(page)).toHaveAttribute('href', '/login?lang=es')
  await signInLink(page).click()

  await expect(page).toHaveURL(new RegExp(`/c/${slug}/?$`))
  await expectHome(page, `E2E ${slug}`)
})

test('@id:public-site-435-3 with the light theme chosen in the app and a light system, the landing is dark from the first paint', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.addInitScript(() => {
    localStorage.setItem('workampo:theme', 'light')
    // The background of each of the first frames that have a body.
    const frames: string[][] = []
    Object.assign(window, { frames_: frames })
    const sample = () => {
      if (document.body)
        frames.push(
          [document.body, document.documentElement].map(
            (node) => getComputedStyle(node).backgroundColor,
          ),
        )
      if (frames.length < 20) requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })

  await page.goto('/')
  await expect(title(page)).toBeVisible()
  await page.waitForFunction(
    () => (window as Window & { frames_?: string[][] }).frames_?.length === 20,
  )

  const frames = await page.evaluate(
    () => (window as Window & { frames_?: string[][] }).frames_ ?? [],
  )
  for (const colours of frames) expect(await page.evaluate(luminanceOf, colours)).toBeLessThan(0.25)
  await expectDark(page)
})

test('@id:public-site-435-3 @id:public-site-435-5 without any script it is dark too, and its language can be changed', async ({
  browser,
}) => {
  const { baseURL } = test.info().project.use
  const context = await browser.newContext({
    ...(baseURL ? { baseURL } : {}),
    ignoreHTTPSErrors: true,
    locale: 'es-ES',
    colorScheme: 'light',
    javaScriptEnabled: false,
  })
  const page = await context.newPage()

  await page.goto('/')

  await expect(title(page)).toBeVisible()
  await expectDark(page)
  await page.getByRole('button', { name: 'Idioma: Español', exact: true }).click()
  await languages(page).getByRole('link', { name: 'Català', exact: true }).click()
  await expect(title(page, TITLES.ca)).toBeVisible()
  await context.close()
})

test('@id:public-site-435-4 the two captures of the app follow the system and the rest stays dark', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  await expect(captures(page)).toHaveCount(2)

  for (const [colorScheme, file] of [
    ['light', /-claro[.-]/],
    ['dark', /-oscuro[.-]/],
  ] as const) {
    await page.emulateMedia({ colorScheme })
    for (const capture of await captures(page).all()) {
      await capture.scrollIntoViewIfNeeded()
      const shown = () =>
        capture.evaluate((img: HTMLImageElement) => (img.naturalWidth > 0 ? img.currentSrc : ''))
      await expect.poll(shown).toMatch(file)
    }
    await expectDark(page)
  }
})

test('@id:public-site-435-5 choosing «Català» in the header shows the landing in Catalan at its address', async ({
  page,
}) => {
  await page.goto('/')

  for (const [button, option, path, lang] of [
    ['Idioma: Español', 'Català', '/ca/', 'ca'],
    ['Idioma: Català', 'English', '/en/', 'en'],
    ['Language: English', 'Español', '/es/', 'es'],
  ] as const) {
    await page.getByRole('button', { name: button, exact: true }).click()
    await languages(page).getByRole('link', { name: option, exact: true }).click()

    await expect(page).toHaveURL((url) => url.pathname === path)
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    await expect(title(page, TITLES[lang])).toBeVisible()
  }
})

test('@id:public-site-794-4 the list of languages closes with a second press, Escape or a press outside', async ({
  page,
}) => {
  await page.goto('/')
  const button = page.getByRole('button', { name: 'Idioma: Español', exact: true })
  const closings = [
    () => button.click(),
    () => page.keyboard.press('Escape'),
    () => page.mouse.click(20, 400),
  ]

  for (const close of closings) {
    await button.click()
    await expect(languages(page)).toBeVisible()
    await close()
    await expect(languages(page)).toBeHidden()
  }
})

test('@id:public-site-435-6 with reduced motion nothing moves and all the content is visible', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  // Animations and transitions that last anything, scroll-driven ones included.
  const moving = () =>
    page.evaluate(
      () =>
        document.getAnimations().filter((animation) => {
          const duration = animation.effect?.getComputedTiming().duration

          return !(typeof duration === 'number' && duration <= 1)
        }).length,
    )

  await page.goto('/')
  await expect(title(page)).toBeVisible()
  expect(await moving()).toBe(0)
  await scrollToTheEnd(page)
  expect(await moving()).toBe(0)

  for (const name of SECTIONS)
    await expect(page.getByRole('heading', { level: 2, name })).toBeVisible()
  // Playwright counts a transparent element as visible: nothing with content may be left faded out.
  const faded = await page.evaluate(() =>
    [...document.querySelectorAll('h1, h2, h3, h4, p, a, button, img, picture')]
      .filter((node) => {
        let opacity = 1
        for (let at: Element | null = node; at; at = at.parentElement)
          opacity *= Number(getComputedStyle(at).opacity)

        return opacity < 0.5 || getComputedStyle(node).visibility === 'hidden'
      })
      .map((node) => node.outerHTML.slice(0, 120)),
  )
  expect(faded).toEqual([])
})

test('@id:public-site-794-7 with reduced motion neither the loose letters nor the screen of the history move', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const moving = () => page.evaluate(() => document.getAnimations().length)
  await page.locator('[data-loose] span').first().hover()
  expect(await moving()).toBe(0)

  const capture = captures(page).last()
  const place = () =>
    capture.evaluate((node) => Math.round(node.getBoundingClientRect().top + scrollY))
  const before = await place()
  await capture.scrollIntoViewIfNeeded()
  await page.mouse.wheel(0, -300)
  // The script has seen that the page goes back up.
  await expect(page.locator('html')).toHaveAttribute('data-up', '')
  expect(await place()).toBe(before)
  expect(await moving()).toBe(0)
})

test('@id:public-site-794-8 sharing an address shows its title and line in its language, with the one picture', async ({
  page,
}) => {
  const pictures = new Set<string>()
  for (const [path, heading, line] of [
    ['/es/', TITLES.es, 'La historia y el sitio de cada animal, a mano de todo el equipo.'],
    ['/en/', TITLES.en, 'Every animal’s history and place, at hand for the whole team.'],
    ['/ca/', TITLES.ca, 'La història i el lloc de cada animal, a mà de tot l’equip.'],
  ] as const) {
    await page.goto(path)
    const shared = (property: string) =>
      page.locator(`meta[property="og:${property}"]`).getAttribute('content')

    expect(await shared('title')).toBe(await page.title())
    expect(await shared('title')).toContain(heading)
    expect(await shared('description')).toBe(line)
    expect(new URL((await shared('url')) ?? '').pathname).toBe(path)
    pictures.add((await shared('image')) ?? '')
  }

  expect(pictures.size).toBe(1)
  // Its address is production's; the same file is served here.
  const [picture = ''] = pictures
  const response = await page.request.get(new URL(picture).pathname)
  expect(response.headers()['content-type']).toBe('image/jpeg')
  expect((await response.body()).length).toBeLessThan(300 * 1024)
  const size = await page.evaluate(async (src) => {
    const image = new Image()
    image.src = src
    await image.decode()

    return [image.naturalWidth, image.naturalHeight]
  }, new URL(picture).pathname)
  expect(size).toEqual([1200, 630])
})

test('@id:public-site-435-7 «Copiar la dirección» copies the contact address and says «Copiada»', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  await expect(page.locator(`a[href="mailto:${CONTACT}"]`)).toBeVisible()

  await page.getByRole('button', { name: 'Copiar la dirección' }).click()

  await expect(page.getByRole('button', { name: 'Copiada' })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(CONTACT)
})

test('@id:public-site-435-8 reloading a page of the app shows the app, not the landing', async ({
  page,
}) => {
  await signInWithCode(page, IN_THREE)
  await expect(page).toHaveURL(/\/companies$/)

  await page.goto('/c/northwind')
  await expectHome(page, 'Northwind')
  expect((await page.reload())?.status()).toBe(200)
  await expectHome(page, 'Northwind')
  expect(pathOf(page)).toBe('/c/northwind')
  await expect(title(page)).toHaveCount(0)

  await page.goto('/companies')
  expect((await page.reload())?.status()).toBe(200)
  await expect(page.getByRole('heading', { level: 1, name: 'Elige una empresa' })).toBeVisible()

  await page.context().clearCookies()
  await page.goto('/login')
  expect((await page.reload())?.status()).toBe(200)
  await expect(page.getByRole('button', { name: 'Continuar', exact: true })).toBeVisible()
})

test('@id:public-site-435-9 no link of the landing leads to a page that does not exist', async ({
  page,
}) => {
  // An address that does not exist says so with its status: what the links are checked against.
  const missing = await page.goto('/no-existe')
  expect(missing?.status()).toBe(404)
  await expect(page.getByRole('heading', { level: 1, name: 'Página no encontrada' })).toBeVisible()

  for (const path of PAGES) {
    await page.goto(path)
    const { origin } = new URL(page.url())
    const hrefs = await page
      .locator('a[href]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''))
    expect(hrefs.length).toBeGreaterThan(0)

    for (const href of new Set(hrefs)) {
      if (href.startsWith('mailto:')) continue
      if (href.startsWith('#')) {
        await expect(page.locator(`[id="${href.slice(1)}"]`), `${path} ${href}`).toHaveCount(1)
        continue
      }
      const url = new URL(href, page.url())
      // Outside our origin only the credit of the cover photo and its licence, never requested here.
      if (url.origin !== origin) {
        expect(['commons.wikimedia.org', 'creativecommons.org']).toContain(url.hostname)
        continue
      }
      expect((await page.request.get(url.href)).status(), `${path} ${href}`).toBe(200)
    }
  }
})

test('@id:public-site-435-10 the landing asks for nothing outside our origin, fonts included', async ({
  page,
}) => {
  const requests: { url: string; type: string }[] = []
  page.on('request', (request) =>
    requests.push({ url: request.url(), type: request.resourceType() }),
  )
  // What the policy blocks is never requested, so it is reported apart.
  const blocked: string[] = []
  await page.exposeFunction('reportBlocked', (what: string) => blocked.push(what))
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const { reportBlocked } = window as Window & { reportBlocked?: (what: string) => void }
      reportBlocked?.(`${event.violatedDirective} ${event.blockedURI}`)
    })
  })

  for (const path of PAGES) {
    const response = await page.goto(path)
    const policy = response?.headers()['content-security-policy'] ?? ''
    expect(policy, path).toContain("default-src 'self'")
    expect(policy, path).not.toMatch(/https?:|\*/)
    await scrollToTheEnd(page)
    await page.waitForLoadState('networkidle')
  }

  const { origin } = new URL(page.url())
  const outside = requests.filter(
    ({ url }) => !url.startsWith('data:') && new URL(url).origin !== origin,
  )
  expect(outside).toEqual([])
  expect(requests.some(({ type }) => type === 'font')).toBe(true)
  expect(blocked).toEqual([])
})

test('@id:public-site-435-11 with a session, the HTML of the landing holds nothing of it and nothing calls the API', async ({
  page,
  playwright,
}) => {
  const email = newEmail()
  await signInWithCode(page, email)
  const slug = `e2e-secreta-${crypto.randomUUID().slice(0, 8)}`
  const created = await page.request.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { name: `E2E ${slug}`, slug, defaultLanguage: 'es', userName: 'E2E' },
  })
  expect(created.status()).toBe(201)
  const { baseURL } = test.info().project.use
  const anonymous = await playwright.request.newContext({
    ...(baseURL ? { baseURL } : {}),
    ignoreHTTPSErrors: true,
    extraHTTPHeaders: { 'Accept-Language': 'es-ES' },
  })

  for (const path of PAGES) {
    const headers = { 'Accept-Language': 'es-ES' }
    const html = await (await page.request.get(path, { headers })).text()
    expect(html).not.toContain(email)
    expect(html).not.toContain(slug)
    expect(html, path).toBe(await (await anonymous.get(path)).text())
  }
  await anonymous.dispose()

  // The app is still open after signing in: out of it first, or its own calls would count.
  await page.goto('about:blank')
  const api: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) api.push(request.url())
  })
  await page.goto('/')
  await expect(title(page)).toBeVisible()
  await scrollToTheEnd(page)
  await page.waitForLoadState('networkidle')
  expect(api).toEqual([])
})
