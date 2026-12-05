import {
  type APIRequestContext,
  type Browser,
  type BrowserContext,
  expect,
  type Page,
  test,
} from '@playwright/test'
import {
  enterCode,
  newEmail,
  signInWithCode,
  validCode,
} from '../../../../e2e/support/acceptance-support'

test.use({ locale: 'en-US' })

const LANGUAGE_COOKIE = '__Host-lang'
const COMPANY = 'Northwind Logistics'

const random = () => crypto.randomUUID().slice(0, 8)
// The segmented control of the page (#279): a radio group whose options are named in their own language.
const languageOption = (page: Page, name: 'English' | 'Español' | 'Català') =>
  page.getByRole('radio', { name })
const continueButton = (page: Page, name: 'Continue' | 'Continuar') =>
  page.getByRole('button', { name, exact: true })

// The shared helpers press «Continuar», so a sign-in on the English screens is this file's own.
async function signInInEnglish(page: Page, email: string) {
  await page.goto('/login')
  await page.getByRole('textbox').fill(email)
  await continueButton(page, 'Continue').click()
  await expect(page.getByText(email)).toBeVisible()
  await enterCode(page, await validCode(email))
}

async function createCompany(api: APIRequestContext, defaultLanguage: 'en' | 'es') {
  const slug = `e2e-northwind-${random()}`
  const response = await api.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { name: COMPANY, slug, defaultLanguage, userName: 'E2E' },
  })
  expect(response.status()).toBe(201)

  return slug
}

async function savedLanguage(page: Page) {
  const response = await page.request.get('/api/me')
  expect(response.status()).toBe(200)

  return ((await response.json()) as { language?: string | null }).language
}

const languageCookie = async (context: BrowserContext) =>
  (await context.cookies()).find((cookie) => cookie.name === LANGUAGE_COOKIE)

const isPatchOfMe = (response: { url(): string; request(): { method(): string } }) =>
  new URL(response.url()).pathname === '/api/me' && response.request().method() === 'PATCH'

test('@id:access-94-1 choosing «Español» on /login switches the page and keeps the typed email', async ({
  page,
  context,
}) => {
  const email = newEmail()
  await page.goto('/login')
  await page.getByRole('textbox').fill(email)
  const before = (await context.cookies()).map((cookie) => cookie.name)

  await languageOption(page, 'Español').click()

  await expect(continueButton(page, 'Continuar')).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveValue(email)
  await expect(languageOption(page, 'Español')).toBeFocused()
  await expect
    .poll(async () => (await context.cookies()).filter((cookie) => !before.includes(cookie.name)))
    .toEqual([
      expect.objectContaining({
        name: LANGUAGE_COOKIE,
        value: 'es',
        // Host-only: Playwright writes a Domain cookie's domain with a leading dot.
        domain: new URL(page.url()).hostname,
        path: '/',
        secure: true,
        httpOnly: false,
        sameSite: 'Lax',
      }),
    ])
})

test('@id:access-94-2 the language chosen before signing in is saved to that account only', async ({
  page,
  context,
}) => {
  const ana = newEmail()
  await page.goto('/login')
  await languageOption(page, 'Español').click()
  await expect(continueButton(page, 'Continuar')).toBeVisible()
  await page.getByRole('textbox').fill(ana)
  await continueButton(page, 'Continuar').click()
  await expect(page.getByText(ana)).toBeVisible()
  const saved = page.waitForResponse(isPatchOfMe)

  await enterCode(page, await validCode(ana))

  expect((await saved).status()).toBe(200)
  expect(await savedLanguage(page)).toBe('es')
  await expect(page.getByLabel('Nombre de la empresa')).toBeVisible()
  await expect.poll(() => languageCookie(context)).toBeUndefined()

  // Before a company exists no screen offers «Cerrar sesión»: the session ends as the menu ends it.
  expect((await page.request.delete('/api/sessions/current')).status()).toBe(204)
  await page.goto('/login')
  await expect(continueButton(page, 'Continue')).toBeVisible()
  const bea = newEmail()
  await signInInEnglish(page, bea)

  await expect(page.getByLabel('Company name')).toBeVisible()
  expect(await savedLanguage(page)).toBeNull()
})

test.describe('with the browser in Spanish', () => {
  test.use({ locale: 'es-ES' })

  test('@id:access-94-3 «English» in the user menu switches the app and follows me to another browser', async ({
    page,
    browser,
  }) => {
    const email = newEmail()
    await signInWithCode(page, email)
    const slug = await createCompany(page.request, 'es')
    await page.goto(`/c/${slug}`)
    await expect(page.getByRole('heading', { name: `Bienvenido a ${COMPANY}` })).toBeVisible()
    await page.getByRole('button', { name: /E2E/ }).click()
    await expect(page.getByRole('menuitemradio', { name: 'English' })).toBeVisible()

    const [saved] = await Promise.all([
      page.waitForResponse(isPatchOfMe),
      page.getByRole('menuitemradio', { name: 'English' }).click(),
    ])

    expect(saved.status()).toBe(200)
    const english = page.getByRole('menuitemradio', { name: 'English' })
    await expect(english).toHaveAttribute('aria-checked', 'true')
    await expect(english).toBeFocused()
    await expect(page.getByRole('menuitem', { name: 'Sign out' })).toBeVisible()
    await expect(page.getByRole('heading', { name: `Welcome to ${COMPANY}` })).toBeVisible()

    // Neither this browser nor the company's default asks for English: only the account can.
    const other = await newPage(browser, 'es-ES')
    await signInWithCode(other, email)
    await other.goto(`/c/${slug}`)
    await expect(other.getByRole('heading', { name: `Welcome to ${COMPANY}` })).toBeVisible()
    await expect(other.locator('html')).toHaveAttribute('lang', 'en')
    await other.context().close()
  })
})

test('@id:access-94-4 without a chosen language the company default wins over the browser', async ({
  page,
}) => {
  await signInInEnglish(page, newEmail())
  await expect(page.getByLabel('Company name')).toBeVisible()
  const slug = await createCompany(page.request, 'es')

  await page.goto(`/c/${slug}`)

  await expect(page.getByRole('heading', { name: `Bienvenido a ${COMPANY}` })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  expect(await savedLanguage(page)).toBeNull()
})

test.describe('with the browser in French', () => {
  test.use({ locale: 'fr-FR' })

  test('@id:access-94-5 /login is in English, and the control says so', async ({ page }) => {
    await page.goto('/login')

    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(continueButton(page, 'Continue')).toBeVisible()
    await expect(languageOption(page, 'English')).toBeChecked()
    await expect(page.getByRole('radio', { checked: true })).toHaveCount(1)
  })
})

test('@id:access-94-6 the document declares lang="es" once the app is in Spanish', async ({
  page,
}) => {
  await page.goto('/login')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')

  await languageOption(page, 'Español').click()

  await expect(continueButton(page, 'Continuar')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
})

// A second browser of its own: contexts made by hand take neither test.use() nor the baseURL.
async function newPage(browser: Browser, locale: string) {
  const { baseURL } = test.info().project.use
  const context = await browser.newContext({
    ...(baseURL ? { baseURL } : {}),
    ignoreHTTPSErrors: true,
    locale,
  })

  return context.newPage()
}

test.describe('with the browser in Spanish on /login', () => {
  test.use({ locale: 'es-ES' })

  test('@id:access-279-1 «EN» in the header switches /login to English without reload and keeps the typed email', async ({
    page,
  }) => {
    const email = newEmail()
    await page.goto('/login')
    await expect(continueButton(page, 'Continuar')).toBeVisible()
    await page.getByRole('textbox').fill(email)
    await markDocument(page)

    await page.getByRole('radio', { name: 'English' }).click()

    await expect(continueButton(page, 'Continue')).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.getByRole('textbox')).toHaveValue(email)
    await expect(page.getByRole('radiogroup', { name: 'Language' })).toBeVisible()
    await expect(page.getByRole('radio', { name: 'English' })).toBeChecked()
    expect(await isSameDocument(page)).toBe(true)
  })
})

// The document is marked once; if a reload happened the mark is gone.
async function markDocument(page: Page) {
  await page.evaluate(() => {
    ;(window as unknown as { __mark?: boolean }).__mark = true
  })
}

const isSameDocument = (page: Page) =>
  page.evaluate(() => (window as unknown as { __mark?: boolean }).__mark === true)
