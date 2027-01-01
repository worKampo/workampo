import { expect, test } from '@playwright/test'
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
