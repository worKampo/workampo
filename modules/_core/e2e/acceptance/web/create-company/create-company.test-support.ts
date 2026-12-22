import { expect, type Page } from '@playwright/test'
import { newEmail, signInWithCode } from '../../../../../../e2e/support/acceptance-support'

// Companies that tests create carry e2e- and a random part, so runs never step on each other (ADR-0029).
export const random = () => crypto.randomUUID().slice(0, 8)

export const nameField = (page: Page) => page.getByLabel('Nombre de la empresa')
export const slugField = (page: Page) => page.getByLabel(/URL/)
export const userNameField = (page: Page) => page.getByLabel('Tu nombre')
export const createButton = (page: Page) => page.getByRole('button', { name: 'Crear empresa' })
export const AVAILABLE = /^Disponible/

export async function openForm(page: Page) {
  // A new account has no company, so signing in lands on the form.
  await signInWithCode(page, newEmail())
  await expect(page).toHaveURL(/\/companies\/new$/)
  await expect(nameField(page)).toBeVisible()
}

export async function fillCompany(page: Page, { name, slug }: { name: string; slug?: string }) {
  await nameField(page).fill(name)
  if (slug !== undefined) await slugField(page).fill(slug)
  if (await userNameField(page).isVisible()) await userNameField(page).fill('E2E')
}
