import { expect, type Page, test } from '@playwright/test'
import { newEmail, signInWithCode } from '../../../../../e2e/support/acceptance-support'
import { buildVersion } from '../../../../../scripts/build/spa-version/spa-version.mjs'

test.use({ locale: 'es-ES' })

// The same values the web build and the Worker of the suite use (playwright.config.ts).
const { version, buildDate } = buildVersion({ env: process.env })
const DATE = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeZone: 'UTC' }).format(
  new Date(buildDate),
)

async function openAboutMenu(page: Page) {
  await signInWithCode(page, newEmail())
  const slug = `e2e-version-${crypto.randomUUID().slice(0, 8)}`
  const created = await page.request.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { name: 'Northwind Logistics', slug, defaultLanguage: 'es', userName: 'E2E' },
  })
  expect(created.status()).toBe(201)
  await page.goto(`/c/${slug}`)
  await page.getByRole('button', { name: 'Sobre worKampo' }).click()
}

test('@id:companies-266-1 @id:companies-830-5 «Sobre worKampo» is the ⓘ of the top row, opens downwards and shows the version of the web, not the user menu', async ({
  page,
}) => {
  await openAboutMenu(page)

  const about = page.getByRole('navigation').getByRole('button', { name: 'Sobre worKampo' })
  const aboutBox = await about.boundingBox()
  const menuBox = await page.getByRole('menu').boundingBox()
  const accountBox = await page.getByRole('button', { name: /E2E/ }).boundingBox()
  if (!aboutBox || !menuBox || !accountBox) throw new Error('the menu is not laid out')
  expect(menuBox.y).toBeGreaterThanOrEqual(aboutBox.y + aboutBox.height - 1)
  expect(aboutBox.y).toBeLessThan(accountBox.y)
  const menu = page.getByRole('menu')
  await expect(menu.getByRole('menuitem', { name: /Ayuda/ })).toBeVisible()
  await expect(menu.getByRole('menuitem', { name: 'Novedades' })).toBeVisible()
  await expect(
    page.getByRole('menuitem', { name: `worKampo ${DATE} · ${version.slice(0, 7)}` }),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /E2E/ }).click()
  await expect(page.getByRole('menuitem', { name: 'Cerrar sesión' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: /^worKampo/ })).toHaveCount(0)
})

test('@id:companies-266-3 @id:public-site-439-2 «Novedades» opens the changelog in another tab, in my language', async ({
  page,
  context,
}) => {
  await openAboutMenu(page)

  const [tab] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('menuitem', { name: 'Novedades' }).click(),
  ])

  // The tab can be handed over while it still loads.
  await expect.poll(() => new URL(tab.url()).pathname).toBe('/docs/changelog')
  await expect(tab.locator('html')).toHaveAttribute('lang', 'es')
  await expect(tab.getByRole('heading', { level: 1, name: 'Novedades', exact: true })).toBeVisible()
})
