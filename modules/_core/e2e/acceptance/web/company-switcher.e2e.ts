import { expect, test } from '@playwright/test'
import { newEmail, signInWithCode } from '../../../../../e2e/support/acceptance-support'
import { createCompany, random } from './company-shell/company-shell.test-support'

test.use({ locale: 'es-ES' })

// Seed (packages/db/seed): linked@example.com owns Clínica Norte, Northwind and Sol Bakery.
const IN_THREE = 'linked@example.com'

test('@id:companies-447-1 choosing another company in the switcher of the menu opens its Inicio, and the menu names it', async ({
  page,
}) => {
  await signInWithCode(page, newEmail())
  const northwind = `e2e-northwind-${random()}`
  const clinica = `e2e-clinica-${random()}`
  await createCompany(page.request, { name: 'Northwind Logistics', slug: northwind })
  await createCompany(page.request, { name: 'Clínica Norte', slug: clinica })
  // Equipo has no page yet (#446): its address opens inside the menu of Northwind Logistics all the same.
  await page.goto(`/c/${northwind}/equipo`)
  const company = page.getByRole('button', { name: /Northwind Logistics/ })
  await expect(company).toBeVisible()

  await company.click()
  await page
    .getByRole('menu')
    .getByRole('menuitemradio', { name: /Clínica Norte/ })
    .click()

  // Its Inicio, not the same page of the other company.
  await expect(page).toHaveURL(new RegExp(`/c/${clinica}/?$`))
  await expect(page.getByRole('heading', { name: 'Bienvenido a Clínica Norte' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Clínica Norte/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Northwind Logistics/ })).toHaveCount(0)
})

test('@id:companies-447-2 the switcher shows my role in each company, ✓ on the current one, and offers no way to create a company', async ({
  page,
}) => {
  await signInWithCode(page, IN_THREE)
  await page.goto('/c/northwind')
  await expect(page.getByRole('heading', { name: 'Bienvenido a Northwind' })).toBeVisible()
  const company = page.getByRole('button', { name: /Northwind/ })
  await expect(company).toHaveAttribute('aria-haspopup', 'menu')
  await expect(company).toHaveAttribute('aria-expanded', 'false')

  // Enter on the company opens it, as Space and a click do (comment «Teclado» of #447).
  await company.focus()
  await page.keyboard.press('Enter')

  await expect(company).toHaveAttribute('aria-expanded', 'true')
  const menu = page.getByRole('menu')
  const rows = menu.getByRole('menuitemradio')
  await expect(rows).toHaveCount(3)
  // In the order of «Elige una empresa», each with my role in it.
  for (const [i, name] of ['Clínica Norte', 'Northwind', 'Sol Bakery'].entries()) {
    await expect(rows.nth(i)).toContainText(name)
    await expect(rows.nth(i)).toContainText('Propietario')
  }
  const current = menu.getByRole('menuitemradio', { name: /Northwind/ })
  await expect(current).toHaveAttribute('aria-checked', 'true')
  await expect(menu.locator('[aria-checked="true"]')).toHaveCount(1)
  // The current company has the focus when the switcher opens, though it is not the first row.
  await expect(current).toBeFocused()
  await expect(menu.getByText(/crear/i)).toHaveCount(0)
  await expect(menu.getByRole('menuitem')).toHaveCount(0)
  // Each row is a link to the company, so it can open in another tab.
  await expect(menu.getByRole('menuitemradio', { name: /Sol Bakery/ })).toHaveAttribute(
    'href',
    /\/c\/sol-bakery\/?$/,
  )

  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(company).toBeFocused()
})
