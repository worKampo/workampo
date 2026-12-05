import { expect, type Page, test } from '@playwright/test'
import { newEmail, signInWithCode } from '../../../../e2e/support/acceptance-support'
import { buildVersion } from '../../../../scripts/build/spa-version.mjs'

test.use({ locale: 'es-ES' })

// The same values the web build and the Worker of the suite use (playwright.config.ts).
const { version, buildDate } = buildVersion({ env: process.env })
const DATE = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeZone: 'UTC' }).format(
  new Date(buildDate),
)

async function openUserMenu(page: Page) {
  await signInWithCode(page, newEmail())
  const slug = `e2e-version-${crypto.randomUUID().slice(0, 8)}`
  const created = await page.request.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { name: 'Northwind Logistics', slug, defaultLanguage: 'es', userName: 'E2E' },
  })
  expect(created.status()).toBe(201)
  await page.goto(`/c/${slug}`)
  await page.getByRole('button', { name: /E2E/ }).click()
}

test('@id:companies-266-1 the user menu shows the version of the web', async ({ page }) => {
  await openUserMenu(page)

  await expect(
    page.getByRole('menuitem', { name: `Versión del ${DATE} · ${version}` }),
  ).toBeVisible()
})

test('@id:companies-266-2 the version is copied with one click', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await openUserMenu(page)

  await page.getByRole('menuitem', { name: /Versión del/ }).click()

  await expect(page.getByRole('status').filter({ hasText: 'Copiada' })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(version)
})

test('@id:companies-266-3 «Novedades» opens the public changelog in another tab', async ({
  page,
  context,
}) => {
  await openUserMenu(page)

  const [tab] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('menuitem', { name: 'Novedades' }).click(),
  ])

  expect(new URL(tab.url()).pathname).toBe('/es/docs/changelog')
})
