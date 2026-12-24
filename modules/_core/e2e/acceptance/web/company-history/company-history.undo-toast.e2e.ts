import { expect, type Page, test } from '@playwright/test'
import { openRecord, openStructure, toast } from '../structure/structure.page.test-support'
import { nameOf, rowsWith, withUnit } from './company-history.undo.test-support'

test.use({ locale: 'es-ES' })

// Ticket #662: «Deshacer» in the toast of a saved change.

// The record of «Finca Norte», open.
async function fincaRecord(page: Page) {
  const { company, unitId } = await withUnit(page, 'Finca Norte')
  await openStructure(page, company.slug)
  const record = await openRecord(page, 'Finca Norte')
  const name = record.getByRole('textbox', { name: 'Nombre' })
  const save = async (value: string) => {
    await name.fill(value)
    await name.press('Enter')
  }

  return { company, unitId, record, name, save }
}

const savedToast = (page: Page) => toast(page, 'Nombre guardado')
const undoIn = (page: Page) =>
  savedToast(page).getByRole('button', { name: 'Deshacer', exact: true })

test('@id:companies-662-1 «Deshacer» in the toast puts «Finca Norte» back in the field, and the history says both', async ({
  page,
}) => {
  const { company, unitId, name, save } = await fincaRecord(page)
  await save('Finca Nrote')

  await undoIn(page).click()

  const undone = toast(page, 'Cambio deshecho')
  await expect(undone).toBeVisible()
  await expect(undone.getByRole('button', { name: 'Deshacer' })).toHaveCount(0)
  await expect(name).toHaveValue('Finca Norte')
  await expect(name).toBeFocused()
  expect(await nameOf(page, { company, unitId })).toBe('Finca Norte')

  await page.goto(`/c/${company.slug}/history`)
  await expect(rowsWith(page, 'Renombró la unidad')).toHaveCount(1)
  await expect(rowsWith(page, 'Deshizo el cambio de nombre')).toHaveCount(1)
})

test('@id:companies-662-1 the toast still undoes once the record is closed', async ({ page }) => {
  const { company, unitId, record, save } = await fincaRecord(page)
  await save('Finca Nrote')
  await expect(savedToast(page)).toBeVisible()
  await record.getByRole('button', { name: 'Cerrar' }).click()
  await expect(record).toBeHidden()

  await undoIn(page).click()

  await expect(toast(page, 'Cambio deshecho')).toBeVisible()
  expect(await nameOf(page, { company, unitId })).toBe('Finca Norte')
})

// The page's clock is Playwright's: `runFor` moves the toast's time.
test('@id:companies-662-7 the toast with «Deshacer» lasts 8 seconds, and stays while pointed at or focused', async ({
  page,
}) => {
  await page.clock.install()
  const { record, save } = await fincaRecord(page)
  const shown = savedToast(page)

  await save('Finca Sur')
  await expect(undoIn(page)).toBeVisible()
  await page.clock.runFor(6000)
  await expect(shown).toBeVisible()
  await page.clock.runFor(2500)
  await expect(shown).toHaveCount(0)

  await save('Finca Este')
  await expect(undoIn(page)).toBeVisible()
  await shown.hover()
  await page.clock.runFor(20_000)
  await expect(shown).toBeVisible()
  await page.mouse.move(0, 0)
  await page.clock.runFor(8500)
  await expect(shown).toHaveCount(0)

  await save('Finca Oeste')
  await expect(undoIn(page)).toBeVisible()
  // Out of the record, whose focus does not leave it.
  await record.getByRole('button', { name: 'Cerrar' }).click()
  await undoIn(page).focus()
  await page.clock.runFor(20_000)
  await expect(undoIn(page)).toBeFocused()
})
