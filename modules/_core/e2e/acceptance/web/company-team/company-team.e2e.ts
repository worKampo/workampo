import { expect, type Locator, test } from '@playwright/test'
import { MOBILE } from '../company-shell/company-shell.test-support'
import { addPeople, isStaging } from '../structure.test-support'
import {
  accessCell,
  addPerson,
  expectTeam,
  figures,
  giveAccess,
  LOCAL_ONLY,
  northwindTree,
  openPerson,
  openTeam,
  people,
  personRow,
  recordOf,
  signInAs,
} from './company-team.test-support'

test.use({ locale: 'es-ES' })

// Ticket #410: Empresa › Equipo, who finds it in the menu, its list and what the administrator of a branch sees.

// Opens «Empresa» in the menu and waits for a page every member has.
async function openCompanySection(menu: Locator) {
  await menu.getByRole('button', { name: 'Empresa' }).click()
  await expect(menu.getByRole('link', { name: 'Estructura' })).toBeVisible()
}

test('@id:companies-410-1 the owner has «Equipo» in the menu, after Estructura, and their access is the whole company as Propietario', async ({
  page,
}) => {
  const { company } = await northwindTree(page)
  await page.goto(`/c/${company.slug}`)
  const sidebar = page.getByRole('complementary')
  await openCompanySection(sidebar)
  const entries = (await sidebar.getByRole('link').allInnerTexts()).map((text) => text.trim())
  const known = ['Estructura', 'Equipo', 'Roles', 'Historial']
  expect(entries.filter((entry) => known.includes(entry))).toEqual(known)

  await sidebar.getByRole('link', { name: 'Equipo' }).click()

  await expectTeam(page)
  await expect(page).toHaveURL(new RegExp(`/c/${company.slug}/team`))
  await expect(accessCell(personRow(page, 'Ana'), 'Propietario')).toContainText(
    /Toda la empresa[\s\S]*Propietario/,
  )
})

// The command palette of the example does not exist: when it does, it takes its entries from the menu's list.
test('@id:companies-410-2 a Miembro has no «Equipo» in the side menu, and its address shows the 403 inside the app', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  const { company } = await northwindTree(page)
  const [email = ''] = await addPeople(company, [
    { name: 'Iván', role: 'member', unitId: company.id },
  ])
  await signInAs(page, email)
  await page.goto(`/c/${company.slug}`)
  const sidebar = page.getByRole('complementary')
  await openCompanySection(sidebar)
  await expect(sidebar.getByRole('link', { name: 'Equipo' })).toHaveCount(0)

  await page.goto(`/c/${company.slug}/team`)

  await expect(page.getByRole('main').getByText('No tienes acceso a esto')).toBeVisible()
  await expect(page.getByRole('main').getByText('Error 403')).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(sidebar).toBeVisible()
})

test('@id:companies-410-2 a Miembro has no «Equipo» in the menu of the phone', async ({ page }) => {
  test.skip(isStaging, LOCAL_ONLY)
  const { company } = await northwindTree(page)
  const [email = ''] = await addPeople(company, [
    { name: 'Iván', role: 'member', unitId: company.id },
  ])
  await signInAs(page, email)
  await page.setViewportSize(MOBILE)
  await page.goto(`/c/${company.slug}`)

  await page.getByRole('button', { name: 'Abrir menú' }).click()

  const menu = page.getByRole('dialog')
  await openCompanySection(menu)
  await expect(menu.getByRole('link', { name: 'Equipo' })).toHaveCount(0)
})

test('@id:companies-410-3 an Administradora in Sede Norte who is Miembro in Almacén Sur shows «Sede Norte +1» and «Administrador»', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, tree } = await northwindTree(page)
  const ana = await addPerson(company, {
    name: 'Ana Prado',
    role: 'admin',
    unitId: tree.sedeNorte,
  })
  await giveAccess(company, { userId: ana.userId, role: 'member', unitId: tree.almacenSur })

  await openTeam(page, company.slug)

  await expect(accessCell(personRow(page, 'Ana Prado'), 'Administrador')).toContainText(
    /Sede Norte\s*\+1[\s\S]*Administrador/,
  )
})

test('@id:companies-410-6 an Administrator of only Sede Norte sees its people and its figures, and nobody else, not even by a link', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, tree } = await northwindTree(page)
  const carla = await addPerson(company, {
    name: 'Carla Sur',
    role: 'admin',
    unitId: tree.sedeSur,
  })
  const [bea = ''] = await addPeople(company, [
    { name: 'Bea', role: 'admin', unitId: tree.sedeNorte },
    { name: 'Dani', role: 'member', unitId: tree.almacenNorte },
  ])
  await signInAs(page, bea)

  await openTeam(page, company.slug)

  await expect(personRow(page, 'Bea')).toBeVisible()
  await expect(personRow(page, 'Dani')).toBeVisible()
  await expect(page.getByText(/^Ves a las personas/)).toHaveCount(0)
  await expect(people(page)).toHaveCount(2)
  const cifras = await figures(page)
  await expect(cifras.getByRole('radio', { name: /^Miembros|^\d+\s*Miembros/ })).toContainText('2')
  await expect(cifras.getByRole('radio', { name: /Propietarios y administradores/ })).toContainText(
    '1',
  )
  // The history is of the whole company: who only administers a branch has no way to it here.
  const dani = await openPerson(page, 'Dani')
  await expect(dani.getByText('Se unió')).toBeVisible()
  await expect(dani.getByRole('tab', { name: 'Accesos (1)' })).toBeVisible()
  await expect(dani.getByRole('tab', { name: 'Historial' })).toHaveCount(0)

  await page.goto(`/c/${company.slug}/team?member=${carla.userId}`)

  const missing = page.getByRole('dialog')
  await expect(missing.getByText('Error 404')).toBeVisible()
  await expect(page.locator('body')).not.toContainText('Carla Sur')
  await expect(recordOf(page, 'Carla Sur')).toHaveCount(0)
})
