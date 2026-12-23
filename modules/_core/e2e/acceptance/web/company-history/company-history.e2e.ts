import { expect, type Page, test } from '@playwright/test'
import { signInWithCode } from '../../../../../../e2e/support/acceptance-support'
import { addPeople, isStaging, ownNorthwind } from '../structure.test-support'
import { insertRenames } from './company-history.test-support'

test.use({ locale: 'es-ES' })

// Ticket #462: Empresa › Historial, the page, its table and who opens it. The changes and the roles of other
// people are written into the local database, so these do not run against a deployed environment.
const LOCAL_ONLY = 'changes and the roles of other people are written into the local database'

async function expectNoAccess(page: Page) {
  await expect(page.getByText('No tienes acceso a esto')).toBeVisible()
  await expect(page.getByText('Error 403')).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
}

test('@id:companies-462-1 the history shows the 50 most recent changes and «Cargar más» adds the older ones under them, with no total', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  const { company } = await ownNorthwind(page, { empty: true })
  const { id: actorId } = (await (await page.request.get('/api/me')).json()) as { id: string }
  // Creating the company writes a few changes of its own, newer than these.
  const names = Array.from({ length: 60 }, (_, i) => `Lote ${String(i + 1).padStart(2, '0')}`)
  await insertRenames(company, { actorId, names })

  await page.goto(`/c/${company.slug}`)
  const sidebar = page.getByRole('complementary')
  await sidebar.getByRole('button', { name: 'Empresa' }).click()
  await sidebar.getByRole('link', { name: 'Historial' }).click()
  await expect(page).toHaveURL(new RegExp(`/c/${company.slug}/history`))

  const main = page.getByRole('main')
  const rows = page.getByRole('table').getByRole('row')
  const loadMore = page.getByRole('button', { name: 'Cargar más' })
  // The header row and 50 changes.
  await expect(rows).toHaveCount(51)
  await expect(rows.filter({ hasText: 'Lote 01' })).toHaveCount(1)
  await expect(rows.filter({ hasText: 'Lote 40' })).toHaveCount(1)
  await expect(rows.filter({ hasText: 'Lote 60' })).toHaveCount(0)
  await expect(page.getByText('50 cambios · últimos 30 días')).toBeVisible()
  await expect(main).not.toContainText(/6\d cambios|de 6\d/)
  const first = await rows.allInnerTexts()

  await loadMore.click()

  await expect(rows.filter({ hasText: 'Lote 60' })).toHaveCount(1)
  await expect(loadMore).toHaveCount(0)
  const all = await rows.allInnerTexts()
  expect(all.slice(0, first.length)).toEqual(first)
  expect(all.at(-1)).toContain('Lote 60')
  await expect(page.getByText(`${all.length - 1} cambios · últimos 30 días`)).toBeVisible()
})

test('@id:companies-462-2 an Administrator of Sede Norte has no «Historial» in the menu, and its address shows the no-access page', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  const [branchAdmin] = await addPeople(company, [
    { name: 'Bea', role: 'admin', unitId: tree.sedeNorte },
  ])
  await page.context().clearCookies()
  await signInWithCode(page, branchAdmin ?? '')

  await page.goto(`/c/${company.slug}`)
  const sidebar = page.getByRole('complementary')
  await sidebar.getByRole('button', { name: 'Empresa' }).click()
  // The section is open, with what Bea does have.
  await expect(sidebar.getByRole('link', { name: 'Estructura' })).toBeVisible()
  await expect(sidebar.getByRole('link', { name: 'Historial' })).toHaveCount(0)

  await page.goto(`/c/${company.slug}/history`)

  await expectNoAccess(page)
})

for (const [role, label] of [
  ['member', 'Miembro'],
  ['viewer', 'Lector'],
] as const) {
  test(`@id:companies-462-3 a ${label} who opens the address of the history sees the no-access page`, async ({
    page,
  }) => {
    test.skip(isStaging, LOCAL_ONLY)
    const { company } = await ownNorthwind(page, { empty: true })
    const [reader] = await addPeople(company, [{ name: 'Iván', role, unitId: company.id }])
    await page.context().clearCookies()
    await signInWithCode(page, reader ?? '')

    await page.goto(`/c/${company.slug}/history`)

    await expectNoAccess(page)
  })
}
