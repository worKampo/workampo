import { expect, test } from '@playwright/test'
import { signInWithCode } from '../../../../../e2e/support/acceptance-support'

test.use({ locale: 'es-ES' })

test('someone of Support finds an account, goes to its company and from there to its people', async ({
  page,
}) => {
  await signInWithCode(page, 'bo.support@example.com')
  await expect(page).toHaveURL(/\/home$/)

  const menu = page.getByRole('navigation', { name: 'Principal' })
  await menu.getByRole('button', { name: 'Clientes' }).click()
  await menu.getByRole('link', { name: 'Usuarios' }).click()
  await page.getByRole('searchbox').fill('linked@')
  await page.getByRole('link', { name: 'Linked Tester' }).click()

  const account = page.getByRole('dialog', { name: /Linked Tester/ })
  await account.getByRole('link', { name: 'Sol Bakery' }).click()

  const company = page.getByRole('dialog', { name: /Sol Bakery/ })
  await company.getByRole('tab', { name: 'Personas (3)' }).click()
  await company.getByRole('link', { name: 'Ver las 3 en Usuarios' }).click()

  await expect(page).toHaveURL(/\/users\?f\.company=/)
  await expect(page.getByRole('button', { name: /Sol Bakery/ })).toBeVisible()
  // The heading of the table and the three people of the company.
  await expect(page.getByRole('row')).toHaveCount(4)
})
