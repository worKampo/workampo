import { expect, type Page, test } from '@playwright/test'
import { MOBILE, openOwnCompany } from './company-shell/company-shell.test-support'
import { LOCAL_ONLY, signInAs } from './company-team/company-team.test-support'
import { addPeople, isStaging, ownNorthwind } from './structure.test-support'

test.use({ locale: 'es-ES' })

// Ticket #408: Empresa › Roles, what each role can do. E4 (an action with no text) is proved next to the texts.

const matrix = (page: Page) => page.getByRole('table', { name: 'Qué puede hacer' })
const toTeam = (page: Page) => page.getByRole('main').getByRole('link', { name: 'Equipo' })

test('@id:companies-408-1 the four roles in a table, from the menu, with what is only in part in words', async ({
  page,
}) => {
  await openOwnCompany(page)
  const sidebar = page.getByRole('complementary')
  await sidebar.getByRole('button', { name: 'Empresa' }).click()

  await sidebar.getByRole('link', { name: 'Roles' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Roles' })).toBeVisible()
  await expect(page).toHaveTitle(/^Roles · Northwind Logistics/)
  await expect(matrix(page).getByRole('columnheader')).toHaveText([
    'Qué puede hacer',
    'Propietario',
    'Administrador',
    'Miembro',
    'Lector',
  ])
  const units = matrix(page).getByRole('row', { name: /Crear, mover y desactivar unidades/ })
  await expect(units.getByRole('cell').nth(1)).toHaveText('Dentro de su unidad, no en ella')
  // Ticket #752: at 1280 px, the default window, this action fits in one line.
  const lines = await matrix(page)
    .getByRole('rowheader', { name: 'Quitar a alguien de la empresa' })
    .evaluate((cell) => {
      const text = document.createRange()
      text.selectNodeContents(cell)
      return text.getClientRects().length
    })
  expect(lines).toBe(1)
  await toTeam(page).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Equipo' })).toBeVisible()
})

test('@id:companies-408-2 a Lector sees it too, without the link to Equipo', async ({ page }) => {
  test.skip(isStaging, LOCAL_ONLY)
  const { company } = await ownNorthwind(page, { empty: true })
  const [email = ''] = await addPeople(company, [
    { name: 'Luis', role: 'viewer', unitId: company.id },
  ])
  await signInAs(page, email)

  await page.goto(`/c/${company.slug}/roles`)

  await expect(matrix(page)).toBeVisible()
  await expect(page.getByText('Los roles son los mismos en todas las empresas.')).toBeVisible()
  await expect(toTeam(page)).toHaveCount(0)
})

test.describe('on a phone', () => {
  test.use({ viewport: MOBILE, isMobile: true, hasTouch: true })

  // The first page with tabs, so it also proves the rule of #359 on a real one.
  test('@id:companies-408-3 @id:companies-359-4 the chosen role goes in the address and stays after a reload', async ({
    page,
  }) => {
    const { slug } = await openOwnCompany(page)
    await page.goto(`/c/${slug}/roles`)
    const role = (name: string) => page.getByRole('radio', { name })
    await expect(role('Administrador')).toBeChecked()
    expect(new URL(page.url()).search).toBe('')

    await role('Miembro').click()
    await expect(page).toHaveURL(/\/roles\?tab=member$/)
    await page.reload()

    await expect(role('Miembro')).toBeChecked()
    await role('Administrador').click()
    await expect(page).toHaveURL(/\/roles$/)
  })
})
