import { expect, type Locator, test } from '@playwright/test'
import { signedInAs } from '../structure/structure.deactivate.test-support'
import { isStaging } from '../structure.test-support'
import {
  addPerson,
  giveAccess,
  LOCAL_ONLY,
  northwindTree,
  openPerson,
  openTeam,
  personRow,
  recordOf,
  signInAs,
} from './company-team.test-support'

test.use({ locale: 'es-ES' })

// Ticket #414: removing a person from the company, seen by who does it and by who is removed.

const confirmRemoval = async (dialog: Locator) => {
  const confirm = dialog.getByRole('button', { name: 'Quitar de la empresa' })
  await dialog.getByRole('textbox').fill('ELIMINAR')
  await confirm.click()
}

test('@id:companies-414-1 @id:companies-414-2 @id:companies-414-9 who is removed from their record leaves Equipo, sees «Ya no estás en …» in the app they had open and still enters their other company', async ({
  page,
  browser,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, tree } = await northwindTree(page)
  const { email } = await addPerson(company, {
    name: 'Aisha Bello',
    role: 'admin',
    unitId: tree.sedeNorte,
  })
  const person = await signedInAs(browser, email)
  const other = await person.page.request.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: {
      name: 'Granja Sur',
      slug: `e2e-granja-${crypto.randomUUID().slice(0, 8)}`,
      defaultLanguage: 'es',
      userName: 'Aisha',
    },
  })
  expect(other.status()).toBe(201)
  await openTeam(person.page, company.slug)

  await openTeam(page, company.slug)
  const record = await openPerson(page, 'Aisha Bello')
  await record.getByRole('button', { name: 'Quitar a Aisha…' }).click()
  await confirmRemoval(page.getByRole('alertdialog', { name: '¿Quitar a Aisha Bello?' }))

  await expect(page.getByText(/Has quitado a Aisha.* de Northwind Logistics/).first()).toBeVisible()
  await expect(record).toBeHidden()
  await expect(personRow(page, 'Aisha Bello')).toHaveCount(0)

  // Their next request: going to another page of the company they still have on screen.
  await person.page.getByRole('link', { name: 'Estructura' }).first().click()
  await expect(
    person.page.getByRole('heading', { level: 1, name: 'Ya no estás en Northwind Logistics' }),
  ).toBeVisible()
  await expect(person.page.getByText(/sesi[oó]n/i)).toHaveCount(0)

  await person.page.getByRole('link', { name: 'Ir a mis empresas' }).click()
  await expect(person.page.getByText('Granja Sur').first()).toBeVisible()
  await expect(person.page.getByText('Northwind Logistics')).toHaveCount(0)
  const { slug } = (await other.json()) as { slug: string }
  await openTeam(person.page, slug)
  await person.context.close()
})

test('@id:companies-414-7 the row offers it only for who is all inside the branch of who looks', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, tree } = await northwindTree(page)
  const admin = await addPerson(company, {
    name: 'Marc Vila',
    role: 'admin',
    unitId: tree.sedeNorte,
  })
  await addPerson(company, { name: 'Iván Ros', role: 'viewer', unitId: tree.almacenNorte })
  const aisha = await addPerson(company, {
    name: 'Aisha Bello',
    role: 'viewer',
    unitId: tree.almacenNorte,
  })
  await giveAccess(company, { userId: aisha.userId, role: 'viewer', unitId: tree.sedeSur })
  await signInAs(page, admin.email)
  await openTeam(page, company.slug)

  const record = await openPerson(page, 'Aisha Bello')
  await expect(record).toContainText(
    'Tiene accesos fuera de tu rama: quítale los de tu rama desde Accesos.',
  )
  await expect(record.getByRole('button', { name: /^Quitar a Aisha/ })).toHaveCount(0)
  await expect(record).not.toContainText('Sede Sur')
  await page.keyboard.press('Escape')
  await expect(record).toBeHidden()

  await personRow(page, 'Iván Ros').getByRole('button', { name: 'Acciones de Iván Ros' }).click()
  await page.getByRole('menuitem', { name: 'Quitar de la empresa…' }).click()
  await expect(recordOf(page, 'Iván Ros')).toBeAttached()
  await confirmRemoval(page.getByRole('alertdialog', { name: '¿Quitar a Iván Ros?' }))
  await expect(personRow(page, 'Iván Ros')).toHaveCount(0)
  await expect(personRow(page, 'Aisha Bello')).toBeVisible()
})
