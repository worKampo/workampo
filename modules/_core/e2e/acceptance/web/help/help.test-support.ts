import { expect, type Page } from '@playwright/test'
import { newEmail, signInWithCode } from '../../../../../../e2e/support/acceptance-support'

export const title = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name, exact: true })

// A signed-in person, named E2E, with a company, standing on its Estructura.
export async function openStructure(page: Page) {
  await signInWithCode(page, newEmail())
  const slug = `e2e-help-${crypto.randomUUID().slice(0, 8)}`
  const created = await page.request.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { name: 'Northwind Logistics', slug, defaultLanguage: 'es', userName: 'E2E' },
  })
  expect(created.status()).toBe(201)
  await page.goto(`/c/${slug}/structure`)
  await expect(title(page, 'Estructura')).toBeVisible()
}

export async function chooseInUserMenu(page: Page, option: string) {
  await page.getByRole('button', { name: /E2E/ }).click()
  await page.getByRole('menuitemradio', { name: option }).click()
  await expect(page.getByRole('menuitemradio', { name: option })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await page.keyboard.press('Escape')
}
