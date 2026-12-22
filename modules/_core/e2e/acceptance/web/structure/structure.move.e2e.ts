import { expect, test } from '@playwright/test'
import {
  addPeople,
  createUnit,
  deactivate,
  isStaging,
  ownNorthwind,
  units,
} from '../structure.test-support'
import { moveUnit } from './structure.deactivate.test-support'
import { levelOf, openStructure, rowMenu, toast, unitRow } from './structure.page.test-support'

test.use({ locale: 'es-ES' })

// Ticket #73: Empresa › Estructura, moving a unit inside the tree of the company's units. «Northwind
// Logistics» has Sede Norte (Almacén Norte, Oficina Norte), Sede Sur (Almacén Sur) and Finanzas.

test('@id:companies-73-9 «Mover…» offers neither the unit, what it holds nor inactive units, and says who loses and gains the access', async ({
  page,
}) => {
  test.skip(isStaging, 'an inactive unit is made in the local database')
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  await createUnit(page.request, {
    slug: company.slug,
    parentId: tree.almacenNorte,
    name: 'Pasillo 1',
    kind: 'Zona',
  })
  const archivo = await createUnit(page.request, {
    slug: company.slug,
    parentId: company.id,
    name: 'Archivo',
    kind: 'Sede',
  })
  await deactivate(company, archivo)
  await openStructure(page, company.slug)

  await rowMenu(page, 'Almacén Norte').click()
  await page.getByRole('menuitem', { name: 'Mover…' }).click()

  const dialog = page.getByRole('dialog', { name: /Mover Almacén Norte/ })
  await expect(dialog).toBeVisible()
  const move = dialog.getByRole('button', { name: 'Mover', exact: true })
  await expect(dialog.getByLabel('Nuevo lugar')).toContainText('Sede Norte')
  await expect(move).toBeDisabled()
  await expect(dialog).toContainText(/pierde el acceso quien solo lo tenía por Sede Norte/)
  await expect(dialog).toContainText(/lo gana quien lo tenga en el nuevo lugar/)

  await dialog.getByLabel('Nuevo lugar').click()
  const options = page.getByRole('menuitemradio')
  await expect(options.filter({ hasText: 'Sede Sur' })).toBeVisible()
  await expect(options.filter({ hasText: 'Oficina Norte' })).toBeVisible()
  await expect(options.filter({ hasText: 'Almacén Norte' })).toHaveCount(0)
  await expect(options.filter({ hasText: 'Pasillo 1' })).toHaveCount(0)
  await expect(options.filter({ hasText: 'Archivo' })).toHaveCount(0)

  await options.filter({ hasText: 'Sede Sur' }).click()
  await expect(move).toBeEnabled()
})

test('@id:companies-73-10 moving Almacén Norte into Sede Sur takes what it holds with it', async ({
  page,
}) => {
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  const pasillo = await createUnit(page.request, {
    slug: company.slug,
    parentId: tree.almacenNorte,
    name: 'Pasillo 1',
    kind: 'Zona',
  })
  await openStructure(page, company.slug)
  await rowMenu(page, 'Almacén Norte').click()
  await page.getByRole('menuitem', { name: 'Mover…' }).click()
  const dialog = page.getByRole('dialog', { name: /Mover Almacén Norte/ })
  await dialog.getByLabel('Nuevo lugar').click()
  await page.getByRole('menuitemradio', { name: /Sede Sur/ }).click()

  await dialog.getByRole('button', { name: 'Mover', exact: true }).click()

  await expect(toast(page, 'Almacén Norte está ahora dentro de Sede Sur')).toBeVisible()
  const sedeSurLevel = await levelOf(unitRow(page, 'Sede Sur'))
  expect(await levelOf(unitRow(page, 'Almacén Norte'))).toBe(sedeSurLevel + 1)
  expect(await levelOf(unitRow(page, 'Pasillo 1'))).toBe(sedeSurLevel + 2)
  const all = await units(page.request, company.slug)
  expect(all.find((u) => u.id === tree.almacenNorte)?.parentId).toBe(tree.sedeSur)
  expect(all.find((u) => u.id === pasillo)?.parentId).toBe(tree.almacenNorte)
})

test('@id:companies-586-1 «Mover» is refused when who loses or gains the access changed while deciding, and confirms with the new preview', async ({
  page,
}) => {
  test.skip(isStaging, 'the roles of other people are written into the local database')
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  await addPeople(company, [{ name: 'Iván', role: 'member', unitId: tree.sedeNorte }])
  await openStructure(page, company.slug)
  await rowMenu(page, 'Almacén Norte').click()
  await page.getByRole('menuitem', { name: 'Mover…' }).click()
  const dialog = page.getByRole('dialog', { name: /Mover Almacén Norte/ })
  await dialog.getByLabel('Nuevo lugar').click()
  await page.getByRole('menuitemradio', { name: /Sede Sur/ }).click()
  await expect(dialog).toContainText('Pierden el acceso: Iván.')
  const move = dialog.getByRole('button', { name: 'Mover', exact: true })
  await expect(move).toBeEnabled()

  // Another person moves Sede Sur inside Sede Norte while the dialog is open.
  await moveUnit(page.request, { slug: company.slug, id: tree.sedeSur, parentId: tree.sedeNorte })
  await move.click()

  await expect(dialog).toContainText(
    'La estructura ha cambiado mientras decidías. Revisa lo que cambia ahora y vuelve a confirmar.',
  )
  await expect(dialog).not.toContainText('Pierden el acceso: Iván.')
  await expect(toast(page, 'Almacén Norte está ahora dentro de Sede Sur')).toHaveCount(0)
  const before = await units(page.request, company.slug)
  expect(before.find((u) => u.id === tree.almacenNorte)?.parentId).toBe(tree.sedeNorte)

  await move.click()

  await expect(toast(page, 'Almacén Norte está ahora dentro de Sede Sur')).toBeVisible()
  const after = await units(page.request, company.slug)
  expect(after.find((u) => u.id === tree.almacenNorte)?.parentId).toBe(tree.sedeSur)
})
