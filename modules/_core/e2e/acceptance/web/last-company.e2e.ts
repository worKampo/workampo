import { expect, type Page, test } from '@playwright/test'
import {
  FAKE_VALID_CODE,
  newEmail,
  signInWithCode,
  signInWithCodeAt,
} from '../../../../../e2e/support/acceptance-support'
import { createCompany, random } from './company-shell/company-shell.test-support'
import {
  addPerson,
  LOCAL_ONLY,
  northwindTree,
  openPerson,
  openTeam,
} from './company-team/company-team.test-support'
import { signedInAs } from './structure/structure.deactivate.test-support'
import { isStaging } from './structure.test-support'

test.use({ locale: 'es-ES' })

// Ticket #730: whoever has several companies enters straight into the last one opened in that browser.

const home = (slug: string) => new RegExp(`/c/${slug}/?$`)

async function openCompany(page: Page, { slug, name }: { slug: string; name: string }) {
  await page.goto(`/c/${slug}`)
  await expect(page.getByRole('heading', { name: `Bienvenido a ${name}` })).toBeVisible()
}

async function expectPicker(page: Page) {
  await expect(page).toHaveURL(/\/companies$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Elige una empresa' })).toBeVisible()
}

async function signOut(page: Page) {
  await page.getByRole('button', { name: /E2E/ }).click()
  await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click()
  await expect(page).toHaveURL(/\/login$/)
}

// A new account with two companies, that has opened neither in this browser.
async function withTwoCompanies(page: Page) {
  const email = newEmail()
  await signInWithCode(page, email)
  await expect(page).toHaveURL(/\/companies\/new$/)
  const northwind = { name: 'Northwind Logistics', slug: `e2e-northwind-${random()}` }
  const bakery = { name: 'Sol Bakery', slug: `e2e-bakery-${random()}` }
  await createCompany(page.request, northwind)
  await createCompany(page.request, bakery)

  return { email, northwind, bakery }
}

test('@id:companies-730-1 @id:companies-730-2 the first time I choose, and after signing out and in again I am back in the last one', async ({
  page,
}) => {
  const { email, bakery } = await withTwoCompanies(page)
  await page.goto('/home')
  await expectPicker(page)
  await page.getByRole('link', { name: /Sol Bakery/ }).click()
  await expect(page.getByRole('heading', { name: 'Bienvenido a Sol Bakery' })).toBeVisible()

  await signOut(page)
  await signInWithCode(page, email)

  await expect(page).toHaveURL(home(bakery.slug))
  await expect(page.getByRole('heading', { name: 'Bienvenido a Sol Bakery' })).toBeVisible()
})

test('@id:companies-730-4 @id:access-730-1 a link to a page wins over the last company, and the landing does not', async ({
  page,
}) => {
  const { email, northwind, bakery } = await withTwoCompanies(page)
  await openCompany(page, bakery)
  await signOut(page)

  await signInWithCodeAt(page, { email, path: '/login?returnTo=/' })
  await expect(page).toHaveURL(home(bakery.slug))
  await expect(page.getByRole('heading', { name: 'Bienvenido a Sol Bakery' })).toBeVisible()
  await signOut(page)

  const team = `/c/${northwind.slug}/team`
  await signInWithCodeAt(page, { email, path: `/login?returnTo=${encodeURIComponent(team)}` })
  await expect(page).toHaveURL(new RegExp(`${team}$`))
  await expect(page.getByRole('heading', { level: 1, name: 'Equipo' })).toBeVisible()
})

test('@id:companies-730-3 @id:companies-730-5 neither who was removed from it nor another account goes to the last company', async ({
  page,
  browser,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, tree } = await northwindTree(page)
  const access = { role: 'admin', unitId: tree.sedeNorte } as const
  const { email } = await addPerson(company, { name: 'Aisha Bello', ...access })
  const { email: another } = await addPerson(company, { name: 'Marta Vila', ...access })
  const person = await signedInAs(browser, email)
  await expect(person.page).toHaveURL(home(company.slug))
  const others = ['Granja Sur', 'Taller Norte']
  for (const name of others)
    await createCompany(person.page.request, { name, slug: `e2e-otra-${random()}` })
  await openCompany(person.page, company)

  // Another account of the same browser, with that company and one more, which it has not opened here.
  await person.context.clearCookies()
  await person.page.request.post('/api/sessions', {
    data: { email: another, code: FAKE_VALID_CODE },
  })
  await createCompany(person.page.request, { name: 'Otra Más', slug: `e2e-otra-${random()}` })
  await person.page.goto('/home')
  await expectPicker(person.page)
  await expect(person.page.getByRole('link', { name: /Northwind Logistics/ })).toBeVisible()

  // The owner removes the first account.
  await openTeam(page, company.slug)
  const record = await openPerson(page, 'Aisha Bello')
  await record.getByRole('button', { name: 'Quitar a Aisha…' }).click()
  const dialog = page.getByRole('alertdialog', { name: '¿Quitar a Aisha Bello?' })
  await dialog.getByRole('textbox').fill('ELIMINAR')
  await dialog.getByRole('button', { name: 'Quitar de la empresa' }).click()
  await expect(record).toBeHidden()

  await person.context.clearCookies()
  await signInWithCode(person.page, email)
  await expectPicker(person.page)
  for (const name of others)
    await expect(person.page.getByRole('link', { name: new RegExp(name) })).toBeVisible()
  await expect(person.page.getByText('Northwind Logistics')).toHaveCount(0)
  await person.context.close()
})
