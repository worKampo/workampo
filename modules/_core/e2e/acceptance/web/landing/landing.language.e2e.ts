import { expect, type Page, test } from '@playwright/test'
import { languages, TITLES, title } from './landing.test-support'

test.use({ locale: 'es-ES' })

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

test('@id:public-site-794-4 the list of languages opens on hover, the first press keeps it and once closed it stays closed', async ({
  page,
}) => {
  await page.goto('/')
  const button = page.getByRole('button', { name: 'Idioma: Español', exact: true })

  await button.hover()
  await expect(languages(page)).toBeVisible()
  await button.click()
  // Time for the browser to act on the press, and for a hover to open the list again.
  await page.waitForTimeout(500)
  await expect(languages(page)).toBeVisible()
  await button.click()
  await expect(languages(page)).toBeHidden()

  // Closed before the hover had opened it: a slower hover, so that the presses always come first.
  await page.mouse.move(20, 400)
  await button.evaluate((node) => node.style.setProperty('interest-delay', '1s 0.3s'))
  await button.click()
  await expect(languages(page)).toBeVisible()
  await button.click()
  await expect(languages(page)).toBeHidden()
  await page.waitForTimeout(1500)
  await expect(languages(page)).toBeHidden()
})

for (const path of ['/es/', '/es/docs/']) {
  test(`@id:public-site-834-1 without interestfor the list of languages opens on hover at ${path}`, async ({
    page,
  }) => {
    await forgetInterest(page)
    await page.goto(path)
    const button = page.getByRole('button', { name: 'Idioma: Español', exact: true })
    const list = languages(page)

    await button.hover()
    await expect(list).toBeVisible()
    await expect(list.getByRole('link')).toHaveText(['English', 'Català'])
    const [above, below] = [await button.boundingBox(), await list.boundingBox()]
    if (!above || !below) throw new Error('The button and its list have a place on the page')
    expect(below.y).toBeGreaterThanOrEqual(above.y + above.height - 1)
    expect(Math.abs(below.x - above.x)).toBeLessThan(30)

    // From the button to the list, it stays; out of both, it closes.
    await list.getByRole('link', { name: 'Català' }).hover()
    await page.waitForTimeout(500)
    await expect(list).toBeVisible()
    await page.mouse.move(20, 400)
    await expect(list).toBeHidden()

    // The first press keeps it open with the mouse away, and the second one closes it for good.
    await button.hover()
    await expect(list).toBeVisible()
    await button.click()
    await page.mouse.move(20, 400)
    await page.waitForTimeout(500)
    await expect(list).toBeVisible()
    await button.click()
    await expect(list).toBeHidden()
    await page.waitForTimeout(500)
    await expect(list).toBeHidden()
  })
}

test('@id:public-site-834-4 without interestfor the list of languages stays while the keyboard is on it', async ({
  page,
}) => {
  await forgetInterest(page)
  await page.goto('/es/')
  const button = page.getByRole('button', { name: 'Idioma: Español', exact: true })
  const list = languages(page)

  await button.hover()
  await expect(list).toBeVisible()
  await button.focus()
  await page.keyboard.press('Tab')
  await expect(list.getByRole('link', { name: 'English' })).toBeFocused()
  await page.mouse.move(20, 400)
  await page.waitForTimeout(500)
  await expect(list).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(list.getByRole('link', { name: 'Català' })).toBeFocused()
  await page.waitForTimeout(500)
  await expect(list).toBeVisible()

  await page.keyboard.press('Tab')
  await expect(list).toBeHidden()
})

test.describe('with a finger', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('@id:public-site-834-3 without interestfor a touch opens the list of languages only as a press', async ({
    page,
  }) => {
    await forgetInterest(page)
    await page.goto('/es/')
    const button = page.getByRole('button', { name: 'Idioma: Español', exact: true })
    const list = languages(page)
    const box = await button.boundingBox()
    if (!box) throw new Error('The button has a place on the page')
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    const finger = await page.context().newCDPSession(page)

    // The finger stays down longer than the wait of the hover: a quick tap would not tell them apart.
    await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
    await page.waitForTimeout(250)
    expect(await list.isVisible()).toBe(false)
    await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(list).toBeVisible()
    await page.waitForTimeout(500)
    await expect(list).toBeVisible()

    await button.tap()
    await expect(list).toBeHidden()
    await page.waitForTimeout(500)
    await expect(list).toBeHidden()
  })
})

// As a browser that does not know interestfor, such as Firefox: neither the attribute nor its property.
async function forgetInterest(page: Page) {
  await page.addInitScript(() => {
    Reflect.deleteProperty(HTMLButtonElement.prototype, 'interestForElement')
  })
  await page.route('**/es/**', async (route) => {
    if (route.request().resourceType() !== 'document') return route.fallback()
    const response = await route.fetch()
    const body = (await response.text()).replace(/ interestfor="[^"]*"/, '')
    await route.fulfill({ response, body })
  })
}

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
