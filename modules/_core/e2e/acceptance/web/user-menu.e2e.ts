import { expect, type Page, test } from '@playwright/test'
import { newEmail, signInWithCode } from '../../../../../e2e/support/acceptance-support'

test.use({ locale: 'es-ES' })

const COMPANY = 'Northwind Logistics'
const THEME_KEY = 'workampo:theme'

const isPatchOfMe = (response: { url(): string; request(): { method(): string } }) =>
  new URL(response.url()).pathname === '/api/me' && response.request().method() === 'PATCH'

const dark = (page: Page) => page.locator('html')

async function openUserMenu(page: Page) {
  await signInWithCode(page, newEmail())
  const slug = `e2e-menu-${crypto.randomUUID().slice(0, 8)}`
  const created = await page.request.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { name: COMPANY, slug, defaultLanguage: 'es', userName: 'E2E' },
  })
  expect(created.status()).toBe(201)
  await page.goto(`/c/${slug}`)
  await expect(page.getByRole('heading', { name: `Bienvenido a ${COMPANY}` })).toBeVisible()
  await page.getByRole('button', { name: /E2E/ }).click()
  await expect(page.getByRole('menu')).toBeVisible()

  return slug
}

test('@id:companies-279-1 one click on «CA» in the user menu switches the app to Catalan, menu open', async ({
  page,
}) => {
  await openUserMenu(page)
  await expect(page.getByRole('group', { name: 'Idioma' })).toBeVisible()

  const [saved] = await Promise.all([
    page.waitForResponse(isPatchOfMe),
    page.getByRole('menuitemradio', { name: 'Català' }).click(),
  ])

  expect(saved.status()).toBe(200)
  await expect(page.locator('html')).toHaveAttribute('lang', 'ca')
  await expect(
    page.getByRole('heading', { name: `Et donem la benvinguda a ${COMPANY}` }),
  ).toBeVisible()
  const catalan = page.getByRole('menuitemradio', { name: 'Català' })
  await expect(page.getByRole('menu')).toBeVisible()
  await expect(catalan).toHaveText('CA')
  await expect(catalan).toHaveAttribute('aria-checked', 'true')
  await expect(catalan).toBeFocused()
})

test('@id:companies-279-2 a failed save of the language shows a toast outside the menu and changes nothing', async ({
  page,
}) => {
  await openUserMenu(page)
  await page.route('**/api/me', (route) =>
    route.request().method() === 'PATCH'
      ? route.fulfill({ status: 503, body: 'down' })
      : route.continue(),
  )

  await page.getByRole('menuitemradio', { name: 'English' }).click()

  const toast = page.getByRole('alert').filter({ hasText: 'No se pudo cambiar el idioma' })
  await expect(toast).toBeVisible()
  await expect(page.getByRole('menu').getByRole('alert')).toHaveCount(0)
  await expect(page.getByRole('menu')).toBeVisible()
  await expect(page.getByRole('menuitemradio', { name: 'Español' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  await expect(page.getByRole('heading', { name: `Bienvenido a ${COMPANY}` })).toBeVisible()
  await expect(toast.getByRole('button', { name: 'Reintentar' })).toBeVisible()
})

test('@id:companies-279-3 the chosen theme applies at once and is there from the first paint on the next visit', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' })
  const slug = await openUserMenu(page)
  await expect(page.getByRole('menuitemradio', { name: 'Como el sistema' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await expect(dark(page)).not.toHaveClass(/(^| )dark( |$)/)

  await page.getByRole('menuitemradio', { name: 'Oscuro' }).click()

  await expect(dark(page)).toHaveClass(/(^| )dark( |$)/)
  expect(await page.evaluate((key) => localStorage.getItem(key), THEME_KEY)).toBe('dark')
  // theme.js is blocking in <head>: the class is there when the document has been parsed, before the app runs.
  await page.goto(`/c/${slug}`, { waitUntil: 'commit' })
  await page.waitForFunction(() => document.readyState !== 'loading')
  await expect(dark(page)).toHaveClass(/(^| )dark( |$)/)
})

test('@id:companies-279-4 with «Como el sistema» the app follows the system theme', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await openUserMenu(page)
  await expect(page.getByRole('menuitemradio', { name: 'Como el sistema' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await expect(dark(page)).not.toHaveClass(/(^| )dark( |$)/)

  await page.emulateMedia({ colorScheme: 'dark' })

  await expect(dark(page)).toHaveClass(/(^| )dark( |$)/)
})
