import { expect, test } from '@playwright/test'
import { addPeople, isStaging, ownNorthwind, units } from '../structure.test-support'
import {
  deactivateBranch,
  moveUnit,
  reactivateUnit,
  signedInAs,
} from './structure.deactivate.test-support'
import {
  figures,
  openRecord,
  openStructure,
  rowMenu,
  toast,
  unitRow,
} from './structure.page.test-support'

test.use({ locale: 'es-ES' })

// Ticket #73: Empresa › Estructura, deactivating and reactivating units, and the page of whoever is left with no
// access. «Northwind Logistics» has Sede Norte (Almacén Norte, Oficina Norte), Sede Sur (Almacén Sur) and
// Finanzas. The scenarios that give roles to other people write them into the local database, so they do not run
// against a deployed environment.
const LOCAL_ONLY = 'the roles of other people are written into the local database'

test('@id:companies-73-13 «Desactivar…» on Sede Norte says what stops giving access and who loses it; confirming turns the three off', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  // One person has access only in Almacén Norte; another has it there and in Sede Sur, so keeps it.
  await addPeople(company, [
    { name: 'Iván', role: 'member', unitId: tree.almacenNorte },
    { name: 'Carla', role: 'member', unitId: tree.sedeSur },
  ])
  await openStructure(page, company.slug)

  await rowMenu(page, 'Sede Norte').click()
  await page.getByRole('menuitem', { name: 'Desactivar…' }).click()

  const dialog = page.getByRole('alertdialog', { name: '¿Desactivar Sede Norte?' })
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText(
    'Sede Norte y las 2 unidades que tiene dentro dejan de dar acceso.',
  )
  await expect(dialog).toContainText('1 persona pierde el acceso que tenía solo ahí.')
  await expect(dialog).toContainText('No se borra nada')

  // Cancelling leaves everything as it was.
  await dialog.getByRole('button', { name: 'Cancelar' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(unitRow(page, 'Almacén Norte')).toBeVisible()
  expect((await units(page.request, company.slug)).length).toBe(7)

  await rowMenu(page, 'Sede Norte').click()
  await page.getByRole('menuitem', { name: 'Desactivar…' }).click()
  await page
    .getByRole('alertdialog', { name: '¿Desactivar Sede Norte?' })
    .getByRole('button', { name: 'Desactivar', exact: true })
    .click()

  await expect(toast(page, 'Sede Norte desactivada')).toBeVisible()
  for (const name of ['Sede Norte', 'Almacén Norte', 'Oficina Norte'])
    await expect(unitRow(page, name)).toHaveCount(0)
  for (const name of ['Sede Sur', 'Almacén Sur', 'Finanzas'])
    await expect(unitRow(page, name)).toBeVisible()
  const cifras = await figures(page)
  await expect(cifras.getByRole('radio', { name: /Unidades desactivadas/ })).toContainText('3')
  await cifras.getByRole('radio', { name: /Unidades desactivadas/ }).click()
  for (const name of ['Sede Norte', 'Almacén Norte', 'Oficina Norte'])
    await expect(unitRow(page, name)).toBeVisible()
  await expect(unitRow(page, 'Sede Sur')).toHaveCount(0)
})

test('@id:companies-73-13 a unit nobody depends on deactivates with a short text, from the risky button of its record too', async ({
  page,
}) => {
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  await openStructure(page, company.slug)

  const record = await openRecord(page, 'Oficina Norte')
  await record.getByRole('button', { name: /^Desactivar Oficina Norte/ }).click()

  const dialog = page.getByRole('alertdialog', { name: '¿Desactivar Oficina Norte?' })
  await expect(dialog).toContainText('Oficina Norte deja de dar acceso.')
  await expect(dialog).not.toContainText('persona')
  await dialog.getByRole('button', { name: 'Desactivar', exact: true }).click()

  await expect(toast(page, 'Oficina Norte desactivada')).toBeVisible()
  await expect(unitRow(page, 'Oficina Norte')).toHaveCount(0)
  await expect(unitRow(page, 'Almacén Norte')).toBeVisible()
  const all = await units(page.request, company.slug)
  expect(all.find((u) => u.id === tree.oficinaNorte)).toBeDefined()
})

test('@id:companies-73-14 «Reactivar» on Sede Norte turns it on at once, and what it holds stays off until each one is reactivated', async ({
  page,
}) => {
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  await deactivateBranch(page.request, { slug: company.slug, id: tree.sedeNorte })
  await openStructure(page, company.slug)
  const cifras = await figures(page)
  await cifras.getByRole('radio', { name: /Unidades desactivadas/ }).click()

  await rowMenu(page, 'Sede Norte').click()
  await page.getByRole('menuitem', { name: 'Reactivar' }).click()

  await expect(toast(page, 'Sede Norte vuelve a estar activa')).toBeVisible()
  await cifras.getByRole('radio', { name: /Unidades activas/ }).click()
  await expect(unitRow(page, 'Sede Norte')).toBeVisible()
  await expect(unitRow(page, 'Almacén Norte')).toHaveCount(0)
  await expect(unitRow(page, 'Oficina Norte')).toHaveCount(0)
  await cifras.getByRole('radio', { name: /Unidades desactivadas/ }).click()
  await expect(unitRow(page, 'Almacén Norte')).toBeVisible()
  await expect(unitRow(page, 'Oficina Norte')).toBeVisible()
  await expect(unitRow(page, 'Sede Norte')).toHaveCount(0)

  // Each one is reactivated by itself.
  await rowMenu(page, 'Almacén Norte').click()
  await page.getByRole('menuitem', { name: 'Reactivar' }).click()
  await expect(toast(page, 'Almacén Norte vuelve a estar activa')).toBeVisible()
  await expect(unitRow(page, 'Oficina Norte')).toBeVisible()
})

test('@id:companies-73-15 neither Sede Norte nor what it holds can be picked as a place while it is off, and Almacén Norte cannot be reactivated', async ({
  page,
}) => {
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  await deactivateBranch(page.request, { slug: company.slug, id: tree.sedeNorte })
  await openStructure(page, company.slug)

  // The picker of «Mover…» (the same one «Dentro de» uses).
  await rowMenu(page, 'Finanzas').click()
  await page.getByRole('menuitem', { name: 'Mover…' }).click()
  const dialog = page.getByRole('dialog', { name: /Mover Finanzas/ })
  await dialog.getByLabel('Nuevo lugar').click()
  const options = page.getByRole('menuitemradio')
  await expect(options.filter({ hasText: 'Sede Sur' })).toBeVisible()
  for (const name of ['Sede Norte', 'Almacén Norte', 'Oficina Norte'])
    await expect(options.filter({ hasText: name })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')

  // Sede Norte offers «Reactivar»; Almacén Norte, with its parent still off, does not.
  const cifras = await figures(page)
  await cifras.getByRole('radio', { name: /Unidades desactivadas/ }).click()
  await rowMenu(page, 'Sede Norte').click()
  await expect(page.getByRole('menuitem', { name: 'Reactivar' })).toBeVisible()
  await page.keyboard.press('Escape')
  const inner = rowMenu(page, 'Almacén Norte')
  if (await inner.count()) await inner.click()
  await expect(page.getByRole('menuitem', { name: 'Reactivar' })).toHaveCount(0)
})

test('@id:companies-73-15 once Sede Norte is reactivated, Almacén Norte offers «Reactivar»', async ({
  page,
}) => {
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  await deactivateBranch(page.request, { slug: company.slug, id: tree.sedeNorte })
  await reactivateUnit(page.request, { slug: company.slug, id: tree.sedeNorte })
  await openStructure(page, company.slug)
  const cifras = await figures(page)
  await cifras.getByRole('radio', { name: /Unidades desactivadas/ }).click()

  await rowMenu(page, 'Almacén Norte').click()

  await expect(page.getByRole('menuitem', { name: 'Reactivar' })).toBeVisible()
})

test('@id:companies-73-20 whoever had their only access in Almacén Norte sees «Ya no tienes acceso en Northwind Logistics» on any page, and enters again once it is reactivated', async ({
  page,
  browser,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  const [ivan] = await addPeople(company, [
    { name: 'Iván', role: 'member', unitId: tree.almacenNorte },
  ])
  const person = await signedInAs(browser, ivan ?? '')
  await openStructure(person.page, company.slug)

  // An administrator deactivates Almacén Norte.
  await deactivateBranch(page.request, { slug: company.slug, id: tree.almacenNorte })

  for (const path of [`/c/${company.slug}`, `/c/${company.slug}/structure`]) {
    await person.page.goto(path)
    await expect(
      person.page.getByRole('heading', { name: 'Ya no tienes acceso en Northwind Logistics' }),
    ).toBeVisible()
    await expect(person.page.getByRole('link', { name: 'Ir a mis empresas' })).toBeVisible()
  }
  await person.page.getByRole('link', { name: 'Ir a mis empresas' }).click()
  await expect(person.page).toHaveURL(/\/companies$/)

  await reactivateUnit(page.request, { slug: company.slug, id: tree.almacenNorte })

  await openStructure(person.page, company.slug)
  await expect(
    person.page.getByRole('heading', { name: 'Ya no tienes acceso en Northwind Logistics' }),
  ).toHaveCount(0)
  await person.context.close()
})

test('@id:companies-586-2 «Desactivar» is refused when what turns off changed while deciding, and confirms with the new preview', async ({
  page,
}) => {
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  await openStructure(page, company.slug)
  await rowMenu(page, 'Sede Norte').click()
  await page.getByRole('menuitem', { name: 'Desactivar…' }).click()
  const dialog = page.getByRole('alertdialog', { name: '¿Desactivar Sede Norte?' })
  await expect(dialog).toContainText(
    'Sede Norte y las 2 unidades que tiene dentro dejan de dar acceso.',
  )

  // Another person moves Finanzas inside Sede Norte while the dialog is open.
  await moveUnit(page.request, { slug: company.slug, id: tree.finanzas, parentId: tree.sedeNorte })
  await dialog.getByRole('button', { name: 'Desactivar', exact: true }).click()

  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText(
    'La estructura ha cambiado mientras decidías. Revisa lo que cambia ahora y vuelve a confirmar.',
  )
  await expect(dialog).toContainText(
    'Sede Norte y las 3 unidades que tiene dentro dejan de dar acceso.',
  )
  await expect(toast(page, 'Sede Norte desactivada')).toHaveCount(0)
  const mid = await units(page.request, company.slug)
  expect(mid.length).toBe(7)

  await dialog.getByRole('button', { name: 'Desactivar', exact: true }).click()

  await expect(toast(page, 'Sede Norte desactivada')).toBeVisible()
  for (const name of ['Sede Norte', 'Almacén Norte', 'Oficina Norte', 'Finanzas'])
    await expect(unitRow(page, name)).toHaveCount(0)
  await expect(unitRow(page, 'Sede Sur')).toBeVisible()
})
