import { expect, type Page, test } from '@playwright/test'
import { enterCode, newEmail, validCode } from '../../../e2e/support/acceptance-support'

// Security checks of the interface language (R6, R10) in a real browser. Not acceptance
// scenarios: they cite no @id.

test.use({ locale: 'en-US' })

const NEEDS_SELECT = 'needs the language select of the sign-in screens'
const NEEDS_MENU = 'needs the language group of the user menu'
const COMPANY = 'Northwind Logistics'

async function signInInEnglish(page: Page, email: string) {
  await page.goto('/login')
  await page.getByRole('textbox').fill(email)
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await expect(page.getByText(email)).toBeVisible()
  await enterCode(page, await validCode(email))
}

async function savedLanguage(page: Page) {
  const response = await page.request.get('/api/me')
  expect(response.status()).toBe(200)

  return ((await response.json()) as { language?: string | null }).language
}

// Chromium also logs every 4xx answer, such as /api/me's 401 before signing in, as a console error.
function consoleErrors(page: Page) {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource'))
      errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))

  return errors
}

function patchesOfMe(page: Page) {
  const sent: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/me' && request.method() === 'PATCH')
      sent.push(request.postData() ?? '')
  })

  return sent
}

// A mark in this document only: a full load drops it, an SPA navigation keeps it.
const markDocument = (page: Page) =>
  page.evaluate(() => {
    ;(window as { e2eDocument?: boolean }).e2eDocument = true
  })
const isSameDocument = (page: Page) =>
  page.evaluate(() => (window as { e2eDocument?: boolean }).e2eDocument === true)

for (const value of ['fr', 'ES', '%3Cscript%3E'])
  test(`R6 a language cookie ${JSON.stringify(value)} counts as absent and never reaches the account`, async ({
    page,
    context,
    baseURL,
  }) => {
    test.fail(true, NEEDS_SELECT)
    if (!baseURL) throw new Error('no baseURL')
    const errors = consoleErrors(page)
    const patches = patchesOfMe(page)
    await context.addCookies([
      { name: '__Host-lang', value, url: baseURL, secure: true, sameSite: 'Lax' },
    ])

    await page.goto('/login')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.getByRole('combobox', { name: 'Language' })).toHaveValue('en')
    await signInInEnglish(page, newEmail())

    await expect(page.getByLabel('Company name')).toBeVisible()
    expect(patches).toEqual([])
    expect(await savedLanguage(page)).toBeNull()
    expect(errors).toEqual([])
  })

test('R10 after choosing Spanish and signing out, /login is in the browser language without a reload', async ({
  page,
}) => {
  test.fail(true, NEEDS_MENU)
  await signInInEnglish(page, newEmail())
  await expect(page.getByLabel('Company name')).toBeVisible()
  const slug = `e2e-northwind-${crypto.randomUUID().slice(0, 8)}`
  const created = await page.request.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { name: COMPANY, slug, defaultLanguage: 'en', userName: 'E2E' },
  })
  expect(created.status()).toBe(201)
  await page.goto(`/c/${slug}`)
  await expect(page.getByRole('heading', { name: `Welcome to ${COMPANY}` })).toBeVisible()
  await page.getByRole('button', { name: /E2E/ }).click()
  // An assertion, not the click's wait: a timeout is not the failure test.fail() expects.
  await expect(page.getByRole('menuitemradio', { name: 'Español' })).toBeVisible()
  await page.getByRole('menuitemradio', { name: 'Español' }).click()
  await expect(page.getByRole('heading', { name: `Bienvenido a ${COMPANY}` })).toBeVisible()
  await markDocument(page)

  await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click()

  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  expect(await isSameDocument(page)).toBe(true)
})
