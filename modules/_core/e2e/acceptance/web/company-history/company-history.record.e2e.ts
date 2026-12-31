import { expect, type Page, test } from '@playwright/test'
import { newEmail } from '../../../../../../e2e/support/acceptance-support'
import { addPeople, createUnit, isStaging, ownNorthwind } from '../structure.test-support'
import { insertRemoval } from './company-history.removal.test-support'
import {
  deleteAccount,
  insertRenames,
  leaveCompany,
  moveUnit,
  nameAccount,
  signedInAs,
} from './company-history.test-support'

test.use({ locale: 'es-ES' })

// Ticket #596: the record of each change of Empresa › Historial and the summary card of a person. The roles of
// other people and some entries are written into the local databases.
const LOCAL_ONLY = 'other people and their entries are written into the local databases'

// Rows stay in the page behind an open drawer, which may hide them from the accessibility tree.
const rowWith = (page: Page, text: string) =>
  page.getByRole('row', { includeHidden: true }).filter({ hasText: text })

// A cell with nothing of its own to press: «Cuándo», the first one.
const openRecord = (page: Page, text: string) =>
  rowWith(page, text).getByRole('cell').first().click()

async function addPerson(
  company: Parameters<typeof addPeople>[0],
  person: Parameters<typeof addPeople>[1][number],
) {
  const [email = ''] = await addPeople(company, [person])

  return { email, ...(await signedInAs(email)) }
}

test('@id:companies-596-1 pressing the row of a move marks it and opens its record, with «Dentro de» before and after and who gains access', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  // Several writes into the local databases, each its own wrangler process.
  test.slow()
  const { company } = await ownNorthwind(page, { empty: true })
  const { slug } = company
  const root = { slug, parentId: company.id }
  const sedeSur = await createUnit(page.request, { ...root, name: 'Sede Sur', kind: 'Sede' })
  const almacenSur = await createUnit(page.request, {
    ...root,
    name: 'Almacén Sur',
    kind: 'Área',
  })
  const lucia = await addPerson(company, { name: 'Lucía', role: 'admin', unitId: company.id })
  await addPeople(company, [{ name: 'Nora Puig', role: 'viewer', unitId: sedeSur }])
  await moveUnit(lucia.api, { slug, unitId: almacenSur, parentId: sedeSur })

  await page.goto(`/c/${slug}/history`)
  const row = rowWith(page, 'Movió la unidad')
  await expect(row).toHaveCount(1)
  await openRecord(page, 'Movió la unidad')

  const record = page.getByRole('dialog', { name: 'Movió la unidad' })
  await expect(record).toBeVisible()
  await expect(row).toHaveAttribute('aria-current', 'true')
  await expect(page).toHaveURL(/[?&]entry=[^&]+/)
  for (const name of ['Qué pasó', 'Qué cambió', 'Consecuencias'])
    await expect(record.getByRole('heading', { name })).toBeVisible()
  await expect(record).toContainText(
    /Qué cambió[\s\S]*Dentro de[\s\S]*Toda la empresa[\s\S]*Sede Sur/,
  )
  await expect(record.getByRole('img', { name: 'pasa a' }).first()).toBeVisible()
  await expect(record).toContainText(/Consecuencias[\s\S]*Nora Puig[\s\S]*\+\s*Lector/)

  // The address opens the same record.
  await page.reload()
  await expect(page.getByRole('dialog', { name: 'Movió la unidad' })).toBeVisible()
})

test('@id:companies-596-2 removing someone with roles in two units says «Finanzas +1» in its row and both paths in its record', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  // Several writes into the local databases, each its own wrangler process.
  test.slow()
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  const jonas = await addPerson(company, { name: 'Jonas', role: 'admin', unitId: company.id })
  const pablo = await addPerson(company, {
    name: 'Pablo Ruiz',
    role: 'member',
    unitId: tree.finanzas,
  })
  await nameAccount(pablo.userId, 'Pablo Ruiz')
  await insertRemoval(company, {
    actorId: jonas.userId,
    userId: pablo.userId,
    direct: [
      { id: tree.finanzas, name: 'Finanzas' },
      { id: tree.almacenNorte, name: 'Almacén Norte' },
    ],
    above: [{ id: tree.sedeNorte, name: 'Sede Norte' }],
  })
  await leaveCompany(company, pablo.userId)

  await page.goto(`/c/${company.slug}/history`)
  const row = rowWith(page, 'Pablo Ruiz')
  await expect(row).toContainText(/Finanzas\s*\+1/)
  await openRecord(page, 'Pablo Ruiz')

  const record = page.getByRole('dialog')
  await expect(record).toBeVisible()
  await expect(record).toContainText('Finanzas')
  await expect(record).toContainText(/Sede Norte\s*›\s*(?:AN)?\s*Almacén Norte/)
  // Each path starts below the company.
  await expect(record).not.toContainText('Toda la empresa')
})

test("@id:companies-596-6 pressing a person's avatar opens their card, with role, state and an email to copy; Esc closes it and gives the focus back", async ({
  page,
  context,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  // Several writes into the local databases, each its own wrangler process.
  test.slow()
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  const aisha = await addPerson(company, {
    name: 'Aisha Bello',
    role: 'admin',
    unitId: tree.sedeNorte,
  })
  const renamed = await aisha.api.patch(`/api/t/${company.slug}/units/${tree.almacenNorte}`, {
    data: { name: 'Almacén Central' },
  })
  expect(renamed.status()).toBe(200)

  await page.goto(`/c/${company.slug}/history`)
  const row = rowWith(page, 'Renombró la unidad')
  await expect(row).toHaveCount(1)
  const avatar = row.getByRole('button', { name: 'Resumen de Aisha Bello' })
  await expect(avatar).toBeVisible()
  await avatar.click()

  const card = page.getByRole('dialog', { name: 'Resumen de Aisha Bello' })
  await expect(card).toContainText('Aisha Bello')
  await expect(card).toContainText(/Administrador\s*·\s*Sede Norte/)
  await expect(card.getByText('Activo', { exact: true })).toBeVisible()
  await expect(card).toContainText(aisha.email)
  await card.getByRole('button', { name: 'Copiar email' }).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(aisha.email)

  await page.keyboard.press('Escape')

  await expect(card).toBeHidden()
  await expect(avatar).toBeFocused()
  // The avatar opens the card, not the record of its row.
  await expect(page).not.toHaveURL(/[?&]entry=/)
})

test('@id:companies-596-7 who left keeps their name, with a «Quitado» card; who deleted the account is «Cuenta eliminada», with no card', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  // Several writes into the local databases, each its own wrangler process.
  test.slow()
  const { company } = await ownNorthwind(page, { empty: true })
  const pablo = await addPerson(company, {
    name: 'Pablo Ruiz',
    role: 'admin',
    unitId: company.id,
  })
  const [noraEmail = newEmail()] = await addPeople(company, [
    { name: 'Nora Puig', role: 'admin', unitId: company.id },
  ])
  const nora = await signedInAs(noraEmail)
  await nameAccount(pablo.userId, 'Pablo Ruiz')
  await nameAccount(nora.userId, 'Nora Puig')
  await insertRenames(company, { actorId: pablo.userId, names: ['Lote de Pablo'] })
  await insertRenames(company, { actorId: nora.userId, names: ['Lote de Nora'] })
  await leaveCompany(company, pablo.userId)
  await leaveCompany(company, nora.userId)
  await deleteAccount(nora.userId)

  await page.goto(`/c/${company.slug}/history`)

  const ofNora = rowWith(page, 'Lote de Nora')
  const who = ofNora.getByRole('cell').filter({ hasText: 'Cuenta eliminada' })
  await expect(who).toHaveCount(1)
  await expect(who.getByRole('button')).toHaveCount(0)
  await expect(who.getByRole('link')).toHaveCount(0)
  await expect(page.locator('body')).not.toContainText('Nora Puig')

  const ofPablo = rowWith(page, 'Lote de Pablo')
  await expect(ofPablo).toContainText('Pablo Ruiz')
  const avatar = ofPablo.getByRole('button', { name: 'Resumen de Pablo Ruiz' })
  await expect(avatar).toBeVisible()
  await avatar.click()

  const card = page.getByRole('dialog', { name: 'Resumen de Pablo Ruiz' })
  await expect(card.getByText('Quitado', { exact: true })).toBeVisible()
  await expect(card).not.toContainText(pablo.email)
  await expect(card.getByRole('button', { name: 'Copiar email' })).toHaveCount(0)
  await expect(card.getByText('Ver en Equipo')).toHaveCount(0)
})
