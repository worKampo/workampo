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
} from '../../../../../e2e/support/acceptance-support'

test.use({ locale: 'en-US' })

const LANGUAGE_COOKIE = '__Host-lang'
const COMPANY = 'Northwind Logistics'

const random = () => crypto.randomUUID().slice(0, 8)
// The sign-in language is a radio group of the top bar (#304): each option is named in its own language.
const languageGroup = (page: Page, name: 'Language' | 'Idioma' = 'Language') =>
  page.getByRole('radiogroup', { name })
const languageOption = (page: Page, name: 'English' | 'Español' | 'Català') =>
  page.getByRole('radio', { name, exact: true })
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
  await expect(languageGroup(page, 'Idioma')).toBeVisible()
  await expect(languageOption(page, 'Español')).toHaveAttribute('aria-checked', 'true')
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

  test('@id:access-325-3 «EN» in «Mi cuenta», opened from the user menu, switches the app and follows me to another browser', async ({
    page,
    browser,
  }) => {
    const email = newEmail()
    await signInWithCode(page, email)
    const slug = await createCompany(page.request, 'es')
    await page.goto(`/c/${slug}`)
    await page.getByRole('button', { name: /E2E/ }).click()
    await page.getByRole('menuitem', { name: 'Mi cuenta' }).press('Enter')
    const title = page.getByRole('heading', { level: 1, name: 'Mi cuenta' })
    await expect(title).toBeFocused()
    await expect(page.getByRole('menu')).toHaveCount(0)
    await expect(page.getByRole('main').getByText(email)).toBeVisible()

    const [saved] = await Promise.all([
      page.waitForResponse(isPatchOfMe),
      languageOption(page, 'English').click(),
    ])

    expect(saved.status()).toBe(200)
    await expect(page.getByRole('heading', { level: 1, name: 'My account' })).toBeVisible()
    await expect(languageOption(page, 'English')).toHaveAttribute('aria-checked', 'true')
    await page.getByRole('button', { name: /E2E/ }).click()
    await expect(page.getByRole('menuitemradio', { name: 'English' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    const other = await newPage(browser, 'es-ES')
    await signInWithCode(other, email)
    await other.goto(`/c/${slug}/account`)
    await expect(other.getByRole('heading', { level: 1, name: 'My account' })).toBeVisible()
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

  test('@id:access-94-5 /login is in English, and the language control says so', async ({
    page,
  }) => {
    await page.goto('/login')

    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(continueButton(page, 'Continue')).toBeVisible()
    await expect(languageOption(page, 'English')).toHaveAttribute('aria-checked', 'true')
    await expect(languageOption(page, 'Español')).toHaveAttribute('aria-checked', 'false')
    await expect(languageOption(page, 'Català')).toHaveAttribute('aria-checked', 'false')
  })
})

// The browser asks for English: Spanish comes from the web's own page.
const enterFromTheSpanishWeb = async (page: Page) => {
  await page.goto('/es/')
  await page.locator('header').getByRole('link', { name: 'Entrar', exact: true }).click()
}

test('@id:access-778-1 «Entrar» on the web in Spanish opens the sign-in in Spanish, and it is not a choice', async ({
  page,
  context,
}) => {
  await enterFromTheSpanishWeb(page)

  await expect(continueButton(page, 'Continuar')).toBeVisible()
  await expect(languageOption(page, 'Español')).toHaveAttribute('aria-checked', 'true')
  expect(await languageCookie(context)).toBeUndefined()

  // Inside too, while the account has none of its own, and the account keeps none.
  const email = newEmail()
  await page.getByRole('textbox').fill(email)
  await continueButton(page, 'Continuar').click()
  await expect(page.getByText(email)).toBeVisible()
  await enterCode(page, await validCode(email))
  await expect(page.getByLabel('Nombre de la empresa')).toBeVisible()
  expect(await savedLanguage(page)).toBeNull()
})

test('@id:access-778-2 the language chosen on the sign-in wins over the page’s', async ({
  page,
}) => {
  await page.goto('/login')
  await languageOption(page, 'Català').click()
  await expect(page.getByRole('button', { name: 'Continua', exact: true })).toBeVisible()

  await enterFromTheSpanishWeb(page)

  await expect(page.getByRole('button', { name: 'Continua', exact: true })).toBeVisible()
  await expect(languageOption(page, 'Català')).toHaveAttribute('aria-checked', 'true')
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

test.describe('with the browser in Spanish on /login', () => {
  test.use({ locale: 'es-ES' })

  test('@id:access-304-1 «EN» at the right of the top bar switches /login to English without a reload and keeps the email', async ({
    page,
  }) => {
    const email = newEmail()
    await page.goto('/login')
    await expect(continueButton(page, 'Continuar')).toBeVisible()
    await page.getByRole('textbox').fill(email)
    // A reload would clear the marker: it is still there once the page is in English.
    await page.evaluate(() => {
      ;(window as unknown as { __noReload: boolean }).__noReload = true
    })
    const group = languageGroup(page, 'Idioma')
    await expect(page.getByRole('banner').getByRole('radiogroup', { name: 'Idioma' })).toBeVisible()
    await expect(page.getByRole('combobox')).toHaveCount(0)
    await expect(group.getByRole('radio')).toHaveText(['EN', 'ES', 'CA'])
    await expect(languageOption(page, 'Español')).toHaveAttribute('aria-checked', 'true')

    await group.getByRole('radio', { name: 'English', exact: true }).click()

    await expect(continueButton(page, 'Continue')).toBeVisible()
    await expect(page.getByRole('textbox')).toHaveValue(email)
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(languageGroup(page, 'Language')).toBeVisible()
    await expect(languageOption(page, 'English')).toHaveAttribute('aria-checked', 'true')
    expect(
      await page.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload),
    ).toBe(true)
  })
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
