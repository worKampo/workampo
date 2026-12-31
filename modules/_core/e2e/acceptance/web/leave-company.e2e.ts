import { expect, test } from '@playwright/test'
import { addPerson, LOCAL_ONLY, northwindTree } from './company-team/company-team.test-support'
import { signedInAs } from './structure/structure.deactivate.test-support'
import { isStaging } from './structure.test-support'

test.use({ locale: 'es-ES' })

// Ticket #768: someone leaves a company from Mi cuenta, with it open in another tab and a company of their own.
test('@id:access-768-1 @id:access-768-2 @id:access-768-3 @id:access-768-6 who leaves the company they have open stays in Mi cuenta, another tab says so, and their own company leads to giving it away', async ({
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
  const { page: mine, context } = await signedInAs(browser, email)
  const slug = `e2e-granja-${crypto.randomUUID().slice(0, 8)}`
  const own = await mine.request.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { name: 'Granja Sur', slug, defaultLanguage: 'es', userName: 'Aisha' },
  })
  expect(own.status()).toBe(201)
  const otherTab = await context.newPage()
  await otherTab.goto(`/c/${company.slug}/team`)
  await expect(otherTab.getByRole('heading', { level: 1, name: 'Equipo' })).toBeVisible()
  const gone = { level: 1, name: 'Ya no estás en Northwind Logistics' } as const

  await mine.goto(`/c/${company.slug}/account`)
  await mine.getByRole('button', { name: 'Salir de Northwind Logistics' }).click()
  const question = mine.getByRole('alertdialog', { name: '¿Salir de Northwind Logistics?' })
  await question.getByRole('button', { name: 'Salir de la empresa' }).click()

  await expect(mine.getByText('Has salido de Northwind Logistics').first()).toBeVisible()
  expect(new URL(mine.url()).pathname).toBe('/account')
  await expect(mine.getByRole('heading', { level: 1, name: 'Mi cuenta' })).toBeVisible()
  await expect(mine.getByRole('heading', gone)).toHaveCount(0)
  await expect(mine.getByRole('link', { name: 'Northwind Logistics' })).toHaveCount(0)

  await otherTab.getByRole('link', { name: 'Estructura' }).first().click()
  await expect(otherTab.getByRole('heading', gone)).toBeVisible()

  // The same session goes on in their own company, which they can only give away.
  await expect(mine.getByRole('button', { name: /^Salir de/ })).toHaveCount(0)
  await mine.getByRole('link', { name: 'Transferir la propiedad de Granja Sur' }).click()
  await expect(mine.getByRole('dialog', { name: 'Transferir la propiedad' })).toBeVisible()
  await expect(mine).toHaveURL(new RegExp(`/c/${slug}/settings$`))
  await context.close()
})
