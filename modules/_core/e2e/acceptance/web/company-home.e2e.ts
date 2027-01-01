import { type APIRequestContext, expect, type Page, test } from '@playwright/test'
import { expectHome, newEmail, signInWithCode } from '../../../../../e2e/support/acceptance-support'

test.use({ locale: 'es-ES' })

const random = () => crypto.randomUUID().slice(0, 8)

async function createCompany(
  api: APIRequestContext,
  { name, slug }: { name: string; slug: string },
) {
  const response = await api.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { name, slug, defaultLanguage: 'es', userName: 'E2E' },
  })
  expect(response.status()).toBe(201)
}

const visibleText = async (page: Page) => (await page.locator('body').textContent()) ?? ''

test('@id:companies-90-1 the home of my company greets me by my name, with my role', async ({
  page,
}) => {
  await signInWithCode(page, newEmail())
  const slug = `e2e-northwind-logistics-${random()}`
  await createCompany(page.request, { name: 'Northwind Logistics', slug })

  await page.goto(`/c/${slug}`)

  await expectHome(page, 'Northwind Logistics')
  await expect(page.getByRole('heading', { level: 1, name: 'Hola, E2E' })).toBeVisible()
  await expect(page.getByRole('main').getByRole('link', { name: /^Propietario/ })).toBeVisible()
})

test('@id:companies-90-1 a long name with unicode and markup is shown as text', async ({
  page,
}) => {
  await signInWithCode(page, newEmail())
  const slug = `e2e-unicode-${random()}`
  const name = 'Cooperativa Agrícola Ñandú <b>Ελλάδα</b> 日本 — Sociedad Limitada Unipersonal'
  await createCompany(page.request, { name, slug })

  await page.goto(`/c/${slug}`)

  await expectHome(page, name)
  await expect(page.locator('b', { hasText: 'Ελλάδα' })).toHaveCount(0)
})

test('@id:companies-90-12 another company shows the same system 404 as one that does not exist', async ({
  page,
  browser,
}) => {
  const other = await browser.newContext({
    ...baseUrl(),
    ignoreHTTPSErrors: true,
    locale: 'es-ES',
  })
  const otherPage = await other.newPage()
  await signInWithCode(otherPage, newEmail())
  const foreign = `e2e-sol-bakery-${random()}`
  await createCompany(otherPage.request, { name: 'E2E Sol Bakery', slug: foreign })
  await other.close()
  await signInWithCode(page, newEmail())
  await createCompany(page.request, { name: 'E2E Northwind', slug: `e2e-northwind-${random()}` })
  const missing = `e2e-missing-${random()}`

  await page.goto(`/c/${foreign}`)
  await expectSystemNotFound(page)
  const foreignText = await visibleText(page)
  await page.goto(`/c/${missing}`)
  await expectSystemNotFound(page)
  const missingText = await visibleText(page)

  expect(foreignText).not.toContain('E2E Sol Bakery')
  expect(foreignText).not.toContain(foreign)
  expect(foreignText).not.toContain('Hola')
  expect(foreignText).toBe(missingText)
  expect((await page.request.get(`/api/t/${foreign}/`)).status()).toBe(404)
})

test('@id:companies-90-13 without a session a company page leads to /login', async ({ page }) => {
  await page.goto('/c/northwind')

  // The page opened travels along, so signing in comes back to it.
  await expect(page).toHaveURL(/\/login\?/)
  const url = new URL(page.url())
  expect(url.pathname).toBe('/login')
  expect(url.searchParams.get('returnTo')).toBe('/c/northwind')
})

// The project's baseURL, for contexts made by hand, which do not inherit it.
function baseUrl() {
  const { baseURL } = test.info().project.use
  return baseURL ? { baseURL } : {}
}

async function expectSystemNotFound(page: Page) {
  await expect(page.getByRole('heading', { level: 1, name: 'Página no encontrada' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Ir al inicio' })).toHaveAttribute('href', '/home')
}
