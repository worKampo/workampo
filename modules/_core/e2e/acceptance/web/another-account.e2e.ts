import { expect, type Page, test } from '@playwright/test'
import { newEmail, signInWithCode } from '../../../../../e2e/support/acceptance-support'

// Ticket #778: two tabs of one browser, which share the session.
test.use({ locale: 'es-ES' })

async function createCompany(page: Page, name: string) {
  const slug = `e2e-account-${crypto.randomUUID().slice(0, 8)}`
  const response = await page.request.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { name, slug, defaultLanguage: 'es', userName: 'E2E' },
  })
  expect(response.status()).toBe(201)

  return slug
}

// Playwright's tabs are all visible and focused at once, so a return is told as the browser tells it.
const comeBackTo = async (page: Page) => {
  await page.bringToFront()
  const asked = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/me')
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await asked
}

const notice = (page: Page) => page.getByText(/Ahora estás con otra cuenta/)

test('@id:access-778-3 a tab left with another account leaves it on coming back, and says which one it is', async ({
  page,
  context,
}) => {
  const ana = newEmail()
  const luis = newEmail()
  await signInWithCode(page, ana)
  await expect(page.getByLabel('Nombre de la empresa')).toBeVisible()
  const northwind = await createCompany(page, 'Northwind de Ana')
  await page.goto(`/c/${northwind}`)
  await expect(page.getByRole('heading', { name: 'Bienvenido a Northwind de Ana' })).toBeVisible()

  const other = await context.newPage()
  expect((await other.request.delete('/api/sessions/current')).status()).toBe(204)
  await signInWithCode(other, luis)
  await expect(other.getByLabel('Nombre de la empresa')).toBeVisible()
  await createCompany(other, 'Sol Bakery de Luis')

  await comeBackTo(page)

  await expect(page.getByRole('heading', { name: 'Bienvenido a Sol Bakery de Luis' })).toBeVisible()
  await expect(page.getByText(`Ahora estás con otra cuenta: ${luis}`)).toBeVisible()
  await expect(page.locator('body')).not.toContainText('Northwind de Ana')
  await expect(page.locator('body')).not.toContainText(ana)
})

test('@id:access-778-4 with the same account what is half written stays, with no notice', async ({
  page,
  context,
}) => {
  await signInWithCode(page, newEmail())
  const field = page.getByLabel('Nombre de la empresa')
  await field.fill('A medio escribir')
  const other = await context.newPage()
  await other.goto('/companies/new')
  await expect(other.getByLabel('Nombre de la empresa')).toBeVisible()

  await comeBackTo(page)

  await expect(field).toHaveValue('A medio escribir')
  await expect(notice(page)).toHaveCount(0)
})
