import { expect, test } from '@playwright/test'
import { signInWithCode } from '../../../../../../e2e/support/acceptance-support'
import { addPeople, isStaging, ownNorthwind } from '../structure.test-support'
import {
  figures,
  openRecord,
  openStructure,
  rowMenu,
  toast,
  unitRow,
  unitRows,
} from './structure.page.test-support'

test.use({ locale: 'es-ES' })

// Ticket #73: Empresa › Estructura, what each role may do in the tree of the company's units. «Northwind
// Logistics» has Sede Norte (Almacén Norte, Oficina Norte), Sede Sur (Almacén Sur) and Finanzas. The scenarios
// that give roles to other people write them into the local database, so they do not run against a deployed
// environment.
const LOCAL_ONLY = 'the roles of other people are written into the local database'

test('@id:companies-73-16 the company row can be neither renamed, moved nor deactivated from the screen', async ({
  page,
}) => {
  const { company } = await ownNorthwind(page)
  await openStructure(page, company.slug)

  const root = unitRows(page).first()
  await expect(root).toContainText('Northwind Logistics')
  await expect(rowMenu(page, 'Northwind Logistics')).toHaveCount(0)
  await root.getByText('Northwind Logistics', { exact: true }).click()

  await expect(page.getByRole('textbox', { name: 'Nombre' })).toHaveCount(0)
  await expect(page.getByRole('menuitem', { name: 'Mover…' })).toHaveCount(0)
  await expect(page.getByRole('menuitem', { name: 'Desactivar…' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Desactivar/ })).toHaveCount(0)
})

for (const [role, label] of [
  ['member', 'Miembro'],
  ['viewer', 'Lector'],
] as const) {
  test(`@id:companies-73-17 a ${label} sees the tree read-only and nobody's accesses`, async ({
    page,
  }) => {
    test.skip(isStaging, LOCAL_ONLY)
    const { company, tree } = await ownNorthwind(page)
    if (!tree) throw new Error('no tree')
    const [reader] = await addPeople(company, [
      { name: 'Iván', role, unitId: company.id },
      { name: 'Bea', role: 'admin', unitId: tree.sedeNorte },
    ])
    await page.context().clearCookies()
    await signInWithCode(page, reader ?? '')

    await openStructure(page, company.slug)

    await expect(
      page.getByText(
        'Solo puedes consultar la estructura. Para cambiarla, pídeselo a un propietario o administrador.',
      ),
    ).toBeVisible()
    await expect(unitRow(page, 'Almacén Norte')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Nueva unidad' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: /^Acciones de / })).toHaveCount(0)
    await expect(page.getByRole('main')).not.toContainText('Bea')
    const record = await openRecord(page, 'Sede Norte')
    await expect(record.getByRole('textbox', { name: 'Nombre' })).toHaveCount(0)
    await expect(record.getByRole('tab', { name: 'Accesos' })).toHaveCount(0)
    await expect(record.getByRole('button', { name: /^Desactivar/ })).toHaveCount(0)
    await expect(record).not.toContainText('Bea')
  })
}

test('@id:companies-73-18 an Administrator of Sede Norte changes what is inside it, never Sede Norte, and sees only its accesses', async ({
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

  await openStructure(page, company.slug)

  await expect(
    page.getByText(
      'Puedes cambiar lo que hay dentro de Sede Norte. Sede Norte y el resto los ves sin poder cambiarlos.',
    ),
  ).toBeVisible()
  await expect(rowMenu(page, 'Sede Norte')).toHaveCount(0)
  await expect(rowMenu(page, 'Almacén Norte')).toBeVisible()
  for (const name of ['Northwind Logistics', 'Sede Sur', 'Almacén Sur', 'Finanzas'])
    await expect(rowMenu(page, name)).toHaveCount(0)

  // Sede Norte's record is read-only, with its accesses.
  const own = await openRecord(page, 'Sede Norte')
  await expect(own.getByRole('textbox', { name: 'Nombre' })).toHaveCount(0)
  await expect(own.getByRole('button', { name: /^Desactivar/ })).toHaveCount(0)
  await own.getByRole('tab', { name: 'Accesos' }).click()
  await expect(own).toContainText('Bea')
  await own.getByRole('button', { name: 'Cerrar' }).click()

  // Sede Sur's has no accesses to see.
  const other = await openRecord(page, 'Sede Sur')
  await expect(other.getByRole('textbox', { name: 'Nombre' })).toHaveCount(0)
  await expect(other.getByRole('tab', { name: 'Accesos' })).toHaveCount(0)
  await other.getByRole('button', { name: 'Cerrar' }).click()

  // Inside Sede Norte: rename, create and move.
  const inside = await openRecord(page, 'Almacén Norte')
  const name = inside.getByRole('textbox', { name: 'Nombre' })
  await name.fill('Almacén Central')
  await name.press('Enter')
  await expect(toast(page, 'Nombre guardado')).toBeVisible()
  await inside.getByRole('button', { name: 'Cerrar' }).click()

  await rowMenu(page, 'Oficina Norte').click()
  await page.getByRole('menuitem', { name: /Añadir (unidad )?dentro/ }).click()
  const drawer = page.getByRole('dialog')
  await drawer.getByRole('textbox', { name: 'Nombre' }).fill('Archivo Norte')
  await drawer.getByRole('combobox', { name: 'Tipo' }).fill('Área')
  await drawer.getByRole('button', { name: 'Crear unidad' }).click()
  await expect(toast(page, 'Unidad creada')).toBeVisible()

  await rowMenu(page, 'Almacén Central').click()
  await page.getByRole('menuitem', { name: 'Mover…' }).click()
  const dialog = page.getByRole('dialog', { name: /Mover Almacén Central/ })
  await dialog.getByLabel('Nuevo lugar').click()
  const options = page.getByRole('menuitemradio')
  await expect(options.filter({ hasText: 'Sede Sur' })).toHaveCount(0)
  await expect(options.filter({ hasText: 'Finanzas' })).toHaveCount(0)
  await options.filter({ hasText: 'Oficina Norte' }).click()
  await dialog.getByRole('button', { name: 'Mover', exact: true }).click()
  await expect(toast(page, 'Almacén Central está ahora dentro de Oficina Norte')).toBeVisible()

  // Deactivates inside Sede Norte, and reactivates it.
  await rowMenu(page, 'Archivo Norte').click()
  await page.getByRole('menuitem', { name: 'Desactivar…' }).click()
  const off = page.getByRole('alertdialog', { name: '¿Desactivar Archivo Norte?' })
  await expect(off).toBeVisible()
  await off.getByRole('button', { name: 'Desactivar', exact: true }).click()
  await expect(toast(page, 'Archivo Norte desactivada')).toBeVisible()
  await expect(unitRow(page, 'Archivo Norte')).toHaveCount(0)
  const cifras = await figures(page)
  await cifras.getByRole('radio', { name: /Unidades desactivadas/ }).click()
  await rowMenu(page, 'Archivo Norte').click()
  await page.getByRole('menuitem', { name: 'Reactivar' }).click()
  await expect(toast(page, 'Archivo Norte vuelve a estar activa')).toBeVisible()
})
