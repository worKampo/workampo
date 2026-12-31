import { expect, test } from '@playwright/test'
import { openOwnCompany } from './company-shell/company-shell.test-support'

test.use({ locale: 'es-ES' })

// Ticket #303: Empresa › Ajustes, from the menu to what everyone sees. Who may not, the names refused and the failures
// are proved next to the page and the API.
test('@id:companies-303-1 @id:companies-303-6 @id:companies-303-7 the owner changes the name and the default language of the company', async ({
  page,
}) => {
  test.slow() // It waits for the queue that writes the entry of the name.
  const { slug } = await openOwnCompany(page, 'Northwind')
  const sidebar = page.getByRole('complementary')
  await sidebar.getByRole('button', { name: 'Empresa', exact: true }).click()
  await sidebar.getByRole('link', { name: 'Ajustes' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Ajustes de Empresa' })).toBeVisible()

  const name = page.getByRole('textbox', { name: 'Nombre de la empresa' })
  await name.fill('Northwind Logistics')
  await name.press('Enter')

  await expect(page.getByText('Nombre guardado')).toBeVisible()
  await expect(sidebar.getByText('Northwind Logistics', { exact: true })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/c/${slug}/settings$`))
  await page.goto(`/c/${slug}/structure`)
  await expect(page.getByRole('main').getByText('Northwind Logistics').first()).toBeVisible()
  // The entry of the name comes after the change, by a queue.
  await expect(async () => {
    await page.goto(`/c/${slug}/history`)
    await expect(page.getByText('Cambió el nombre de la empresa').first()).toBeVisible({
      timeout: 8_000,
    })
  }).toPass({ timeout: 45_000 })

  // A new account has chosen no language, so whoever changes the company's sees it at once, and after a reload.
  await page.goto(`/c/${slug}/settings`)
  await page.getByRole('radio', { name: 'English' }).click()

  await expect(page.getByText('Default language saved')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Company settings' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('radio', { name: 'English' })).toBeChecked()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})
