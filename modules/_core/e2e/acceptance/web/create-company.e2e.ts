import { expect, test } from '@playwright/test'
import { newEmail, signInWithCode } from '../../../../../e2e/support/acceptance-support'

test.use({ locale: 'es-ES' })

test('@id:companies-90-1 creating the first company leads to its home', async ({ page }) => {
  // Companies that tests create carry e2e- and a random part, so runs never step on each other (ADR-0029).
  const suffix = crypto.randomUUID().slice(0, 8)
  const name = `E2E Northwind Logistics ${suffix}`
  // A new account has no company, so signing in lands on the form.
  await signInWithCode(page, newEmail())
  await expect(page).toHaveURL(/\/companies\/new$/)

  await page.getByLabel('Nombre de la empresa').fill(name)
  await page.getByLabel('Tu nombre').fill('E2E')
  await expect(page.getByLabel(/URL/)).toHaveValue(`e2e-northwind-logistics-${suffix}`)
  await expect(page.getByText(/^Disponible/)).toBeVisible()
  await page.getByRole('button', { name: 'Crear empresa' }).click()

  await expect(page).toHaveURL(new RegExp(`/c/e2e-northwind-logistics-${suffix}/?$`))
  await expect(page.getByText(`Bienvenido a ${name}`)).toBeVisible()
})
