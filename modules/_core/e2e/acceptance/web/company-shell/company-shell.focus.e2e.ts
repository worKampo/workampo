import { expect, type Page, test } from '@playwright/test'
import { MOBILE, openOwnCompany } from './company-shell.test-support'

test.use({ locale: 'es-ES' })

// Ticket #167: going to another page moves the focus to its title.

const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name })

test('@id:companies-167-1 @id:companies-167-7 with the keyboard, a page of the menu and Back leave the focus on the title, with no ring', async ({
  page,
}) => {
  const { slug } = await openOwnCompany(page)
  await page.goto(`/c/${slug}/structure`)
  await expect(title(page, 'Estructura')).toBeVisible()
  const nav = page.getByRole('navigation', { name: 'Principal' })
  const team = nav.getByRole('link', { name: 'Equipo', exact: true })
  if (!(await team.isVisible()))
    await nav.getByRole('button', { name: 'Empresa', exact: true }).click()

  await team.press('Enter')

  await expect(title(page, 'Equipo')).toBeFocused()
  await expect(title(page, 'Equipo')).toHaveCSS('outline-style', 'none')

  await page.goBack()

  await expect(title(page, 'Estructura')).toBeFocused()
})

test('@id:companies-167-3 opening a record leaves the focus on it, not on the title of the page', async ({
  page,
}) => {
  const { slug } = await openOwnCompany(page)
  await page.goto(`/c/${slug}/team`)

  await page.getByRole('table').getByRole('link', { name: 'E2E' }).click()

  const record = page.getByRole('dialog')
  await expect(record.getByRole('heading', { level: 2, name: 'E2E' })).toBeFocused()
  await expect(title(page, 'Equipo')).not.toBeFocused()
})

test('@id:companies-167-4 on a phone, choosing a page closes the menu and the focus is on the title, not on the menu button', async ({
  page,
}) => {
  await page.setViewportSize(MOBILE)
  await openOwnCompany(page)
  await page.getByRole('button', { name: 'Abrir menú' }).click()
  const menu = page.getByRole('dialog')
  const team = menu.getByRole('link', { name: 'Equipo', exact: true })
  if (!(await team.isVisible()))
    await menu.getByRole('button', { name: 'Empresa', exact: true }).click()

  await team.click()

  await expect(menu).toHaveCount(0)
  await expect(title(page, 'Equipo')).toBeFocused()
})

test('@id:companies-167-5 a slow page gets the focus on its title once it is there', async ({
  page,
}) => {
  await openOwnCompany(page)
  await page.route(/\/api\/t\/[^/]+\/members(\?|$)/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500))
    await route.continue()
  })
  const nav = page.getByRole('navigation', { name: 'Principal' })
  await nav.getByRole('button', { name: 'Empresa', exact: true }).click()

  await nav.getByRole('link', { name: 'Equipo', exact: true }).click()

  await expect(page.getByRole('main').getByRole('status', { name: 'Cargando' })).toBeVisible()
  await expect(title(page, 'Equipo')).not.toBeFocused()
  await expect(page.getByRole('table')).toBeVisible()
  await expect(title(page, 'Equipo')).toBeFocused()
})
