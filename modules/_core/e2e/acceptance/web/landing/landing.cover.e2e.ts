import { expect, type Page, test } from '@playwright/test'
import { pathOf, signInLink, TITLES, title } from './landing.test-support'

test.use({ locale: 'es-ES' })

// The cover's is the first of the two: the other closes the page.
const createLink = (page: Page) =>
  page.getByRole('link', { name: 'Empieza gratis', exact: true }).first()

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

test('@id:public-site-794-5 on a phone, whose the photo is does not cover the buttons', async ({
  page,
}) => {
  // At 320 it always takes two lines; wider, one or two, depending on the system's letters.
  for (const width of [320, 360, 375, 390]) {
    await page.setViewportSize({ width, height: 740 })
    for (const path of ['/es/', '/en/', '/ca/']) {
      await page.goto(path)
      await page.evaluate(() => document.fonts.ready)
      await page.locator('[popovertarget="credit"]').click()
      const credit = await page.locator('#credit').boundingBox()
      const talk = await page.locator('.cover a[href="#contacto"]').boundingBox()
      if (!credit || !talk) throw new Error(`Not on screen: ${path} at ${width}`)

      expect(credit.y, `${path} at ${width}`).toBeGreaterThanOrEqual(talk.y + talk.height)
    }
  }
})

test('@id:public-site-794-5 in a browser that cannot place it beside the camera, whose the photo is does not cover the buttons either', async ({
  page,
}) => {
  for (const width of [320, 360, 390, 600, 768, 1280]) {
    await page.setViewportSize({ width, height: 740 })
    await page.goto('/es/')
    await page.evaluate(() => document.fonts.ready)
    // What such a browser skips.
    const skipped = await page.evaluate(() => {
      let count = 0
      const skip = (owner: CSSStyleSheet | CSSGroupingRule) => {
        for (let i = owner.cssRules.length - 1; i >= 0; i--) {
          const rule = owner.cssRules[i]
          if (rule instanceof CSSSupportsRule && rule.conditionText.includes('position-area')) {
            owner.deleteRule(i)
            count++
          } else if (rule instanceof CSSGroupingRule) skip(rule)
        }
      }
      for (const sheet of document.styleSheets) skip(sheet)

      return count
    })
    expect(skipped).toBeGreaterThan(0)
    await page.locator('[popovertarget="credit"]').click()
    const credit = await page.locator('#credit').boundingBox()
    const talk = await page.locator('.cover a[href="#contacto"]').boundingBox()
    if (!credit || !talk) throw new Error(`Not on screen at ${width}`)

    expect(credit.x, `at ${width}`).toBeGreaterThanOrEqual(0)
    expect(credit.y, `at ${width}`).toBeGreaterThanOrEqual(talk.y + talk.height)
    expect(credit.y + credit.height, `at ${width}`).toBeLessThanOrEqual(740)
  }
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
