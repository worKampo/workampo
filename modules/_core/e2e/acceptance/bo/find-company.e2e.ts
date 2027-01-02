import { expect, test } from '@playwright/test'
import { signInWithCode } from '../../../../../e2e/support/acceptance-support'

test.use({ locale: 'es-ES' })

test('someone of Support finds a company, reads its people and comes back to the list', async ({
  page,
}) => {
  await signInWithCode(page, 'bo.support@example.com')
  await expect(page).toHaveURL(/\/home$/)

  const menu = page.getByRole('navigation', { name: 'Principal' })
  await menu.getByRole('button', { name: 'Clientes' }).click()
  await menu.getByRole('link', { name: 'Empresas' }).click()
  await expect(page.getByRole('link', { name: 'Northwind', exact: true })).toBeVisible()

  await page.getByRole('searchbox').fill('sol-bak')
  await expect(page.getByRole('link', { name: 'Northwind', exact: true })).toBeHidden()
  await page.getByRole('link', { name: 'Sol Bakery' }).click()

  const record = page.getByRole('dialog', { name: /Sol Bakery/ })
  await expect(record.getByText('linked@example.com')).toBeVisible()
  // Its address opens it again, as when it is sent to someone else of the team.
  await page.reload()
  await record.getByRole('tab', { name: 'Personas (3)' }).click()
  await expect(record.getByText('Sin acceso').first()).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(record).toBeHidden()
  await expect(page.getByRole('searchbox')).toHaveValue('sol-bak')
})
