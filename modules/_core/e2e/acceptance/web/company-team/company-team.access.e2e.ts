import { expect, type Locator, type Page, test } from '@playwright/test'
import { rowsWith } from '../company-history/company-history.undo.test-support'
import { toast } from '../structure/structure.page.test-support'
import { isStaging } from '../structure.test-support'
import {
  accessCell,
  addPerson,
  giveAccess,
  LOCAL_ONLY,
  northwindTree,
  openTeam,
  personRow,
  recordOf,
} from './company-team.test-support'

test.use({ locale: 'es-ES' })

// Ticket #413: giving, changing and removing the accesses of a person from their record.

const NARROW = { width: 320, height: 720 }

// Ana Prado, Miembro in Sede Norte, in the owner's list.
async function anaInTeam(page: Page) {
  const { company, tree } = await northwindTree(page)
  const ana = await addPerson(company, {
    name: 'Ana Prado',
    role: 'member',
    unitId: tree.sedeNorte,
  })

  return { company, tree, ana }
}

const blockOf = (record: Locator) => record.getByRole('group', { name: 'Dar acceso' })
const roleIn = (record: Locator, unit: string) =>
  record.getByRole('combobox', { name: `Rol en ${unit}`, exact: true })
const removeIn = (record: Locator, access: string) =>
  record.getByRole('button', { name: `Quitar ${access}`, exact: true })

async function give(record: Locator, { role, unit }: { role: string; unit: string }) {
  const block = blockOf(record)
  await block.getByLabel('Rol').selectOption(role)
  await block.getByLabel('Dónde').click()
  // Folded inside its parent: found by its name.
  await record.page().getByRole('searchbox', { name: 'Buscar unidad' }).fill(unit)
  await record
    .page()
    .getByRole('menuitemradio', { name: new RegExp(unit) })
    .click()
  await block.getByRole('button', { name: 'Guardar' }).click()
}

const undo = (page: Page, text: string) =>
  toast(page, text).getByRole('button', { name: 'Deshacer', exact: true }).click()

test('@id:companies-413-1 @id:companies-413-8 @id:companies-413-9 @id:companies-413-15 from the row, an access is given, its role changed, removed and brought back, and the history says it all', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company } = await anaInTeam(page)
  await openTeam(page, company.slug)
  await expect(page.getByRole('button', { name: 'Acciones de Ana', exact: true })).toHaveCount(0)

  await page.getByRole('button', { name: 'Acciones de Ana Prado', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Dar acceso…' }).click()

  const record = recordOf(page, 'Ana Prado')
  await expect(record.getByRole('tab', { name: 'Accesos (1)' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(removeIn(record, 'Miembro en Sede Norte')).toHaveAttribute('aria-disabled', 'true')
  await give(record, { role: 'Administrador', unit: 'Almacén Sur' })

  await expect(
    toast(page, 'Ana tiene acceso a Sede Sur › Almacén Sur como Administrador'),
  ).toBeVisible()
  await expect(record.getByRole('tab', { name: 'Accesos (2)' })).toBeVisible()
  await expect(blockOf(record)).toHaveCount(0)

  await roleIn(record, 'Sede Norte').selectOption('Lector')
  await expect(toast(page, 'Ana es ahora Lector en Sede Norte')).toBeVisible()

  await removeIn(record, 'Administrador en Sede Sur › Almacén Sur').click()
  const removed = 'Acceso a Sede Sur › Almacén Sur quitado'
  await expect(toast(page, removed)).toBeVisible()
  await expect(record.getByRole('tab', { name: 'Accesos (1)' })).toBeVisible()
  await undo(page, removed)
  await expect(record.getByRole('tab', { name: 'Accesos (2)' })).toBeVisible()
  await expect(roleIn(record, 'Sede Sur › Almacén Sur')).toHaveValue('admin')

  await record.getByRole('button', { name: 'Cerrar' }).click()
  await expect(accessCell(personRow(page, 'Ana Prado'), 'Administrador')).toContainText('+1')
  await page.goto(`/c/${company.slug}/history`)
  for (const action of ['Dio acceso', 'Cambió el rol', 'Quitó acceso'])
    await expect(rowsWith(page, action, 'Ana Prado')).toHaveCount(1)
  await expect(rowsWith(page, 'Deshizo', 'Ana Prado')).toHaveCount(1)
})

test('@id:companies-413-7 closing the record with a role chosen and not saved asks first', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, ana } = await anaInTeam(page)
  await page.goto(`/c/${company.slug}/team?member=${ana.userId}`)
  const record = recordOf(page, 'Ana Prado')
  await record.getByRole('tab', { name: 'Accesos (1)' }).click()
  await record.getByRole('button', { name: 'Dar acceso' }).click()
  await blockOf(record).getByLabel('Rol').selectOption('Administrador')

  await record.getByRole('button', { name: 'Cerrar' }).click()

  const question = page.getByRole('alertdialog', { name: '¿Descartar los cambios?' })
  await question.getByRole('button', { name: 'Seguir editando' }).click()
  await expect(blockOf(record).getByLabel('Rol')).toHaveValue('admin')
  await record.getByRole('button', { name: 'Cerrar' }).click()
  await question.getByRole('button', { name: 'Descartar' }).click()
  await expect(record).toBeHidden()
})

// What can be moved sideways inside the page, by its text.
const sideways = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('*')]
      .filter((node) => {
        const isScroller = /auto|scroll/.test(getComputedStyle(node).overflowX)

        return (
          (isScroller || node === document.documentElement) && node.scrollWidth > node.clientWidth
        )
      })
      .map((node) => `${node.tagName} ${node.textContent?.slice(0, 40)}`),
  )

test('@id:companies-413-1 on a phone of 320 px the role goes below what the access covers, ✕ stays at the right and nothing moves sideways', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, tree, ana } = await anaInTeam(page)
  await giveAccess(company, { userId: ana.userId, role: 'viewer', unitId: tree.finanzas })
  await page.setViewportSize(NARROW)
  await page.goto(`/c/${company.slug}/team?member=${ana.userId}`)
  const record = recordOf(page, 'Ana Prado')
  await record.getByRole('tab', { name: 'Accesos (2)' }).click()

  const role = await roleIn(record, 'Sede Norte').boundingBox()
  const remove = await removeIn(record, 'Miembro en Sede Norte').boundingBox()
  const note = await record.getByText(/^También en/).boundingBox()
  if (!role || !remove || !note) throw new Error('a piece of the access is not on screen')
  expect(role.y).toBeGreaterThanOrEqual(note.y + note.height)
  expect(remove.x).toBeGreaterThan(role.x + role.width)
  expect(remove.x + remove.width).toBeLessThanOrEqual(NARROW.width)
  expect(await sideways(page)).toEqual([])

  await record.getByRole('button', { name: 'Dar acceso' }).click()
  await expect(blockOf(record)).toBeVisible()
  expect(await sideways(page)).toEqual([])
  await give(record, { role: 'Administrador', unit: 'Almacén Sur' })
  await expect(record.getByRole('tab', { name: 'Accesos (3)' })).toBeVisible()
  expect(await sideways(page)).toEqual([])
})
