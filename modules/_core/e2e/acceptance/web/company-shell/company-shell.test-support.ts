import { type APIRequestContext, expect, type Page } from '@playwright/test'
import {
  expectHome,
  newEmail,
  signInWithCode,
} from '../../../../../../e2e/support/acceptance-support'

export const MOBILE = { width: 375, height: 812 }
// The shell's rail is 64 px wide (issue #92, "Anatomía").
export const RAIL_WIDTH = 64

export const random = () => crypto.randomUUID().slice(0, 8)

export async function createCompany(
  api: APIRequestContext,
  { name, slug }: { name: string; slug: string },
) {
  const response = await api.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { name, slug, defaultLanguage: 'es', userName: 'E2E' },
  })
  expect(response.status()).toBe(201)
}

// A new account that owns one company and is inside it, on its home.
export async function openOwnCompany(page: Page, name = 'Northwind Logistics') {
  const slug = `e2e-northwind-${random()}`
  await openOwnCompanyAt(page, { name, slug })
  return { slug }
}

// The same, for who needs a given address.
export async function openOwnCompanyAt(page: Page, company: { name: string; slug: string }) {
  await signInWithCode(page, newEmail())
  await createCompany(page.request, company)
  await page.goto(`/c/${company.slug}`)
  await expectHome(page, company.name)
}
