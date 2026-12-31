import { expect, test } from '@playwright/test'
import { createUnit, ownNorthwind } from '../structure.test-support'
import { openRecord, openStructure, unitRow, unitRows } from './structure.page.test-support'

test.use({ locale: 'es-ES' })

// Ticket #613: Estructura drawn as a tree, as the prototype, and the tooltips of ✓ and ✕ of the field that saves
// itself (N#607).

// A company with «Sede Norte» and, inside it, «Almacén Norte», nothing else.
async function twoUnits(page: Parameters<typeof ownNorthwind>[0]) {
  const { company } = await ownNorthwind(page, { empty: true })
  const sede = await createUnit(page.request, {
    slug: company.slug,
    parentId: company.id,
    name: 'Sede Norte',
    kind: 'Sede',
  })
  await createUnit(page.request, {
    slug: company.slug,
    parentId: sede,
    name: 'Almacén Norte',
    kind: 'Área',
  })
  await openStructure(page, company.slug)

  return company
}

// Where the unit's name starts, to see the indent on screen.
async function nameX(page: Parameters<typeof ownNorthwind>[0], name: string) {
  const box = await unitRow(page, name).getByRole('link', { name, exact: true }).boundingBox()

  return box?.x ?? Number.NaN
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('@id:companies-613-5 the same tree, with rows at least 56 px high', async ({ page }) => {
    await twoUnits(page)

    await expect(unitRows(page)).toHaveCount(3)
    await expect(page.getByRole('table')).toHaveCount(0)
    await expect(unitRows(page).nth(2)).toHaveAttribute('data-depth', '1')
    expect(await nameX(page, 'Almacén Norte')).toBeGreaterThan(await nameX(page, 'Sede Norte'))
    await expect(page.getByRole('button', { name: 'Plegar Sede Norte' })).toBeVisible()
    for (const row of await unitRows(page).all())
      expect((await row.boundingBox())?.height).toBeGreaterThanOrEqual(56)
  })
})

test('@id:companies-613-6 hovering ✓ for the first time shows «Guardar · Enter», and ✕ with the focus «Descartar cambios · Esc»', async ({
  page,
}) => {
  await twoUnits(page)
  const record = await openRecord(page, 'Almacén Norte')
  const name = record.getByRole('textbox', { name: 'Nombre' })
  await name.fill('Almacén Central')
  const save = record.getByRole('button', { name: 'Guardar', exact: true })
  const discard = record.getByRole('button', { name: 'Descartar cambios', exact: true })
  const tooltip = (text: string) => page.getByRole('tooltip').filter({ hasText: text })

  await save.hover()
  await expect(tooltip('Guardar · Enter')).toBeVisible()

  await discard.hover()
  await expect(tooltip('Descartar cambios · Esc')).toBeVisible()

  // Away from both, and then the focus alone: they are out of the tab order, so it is given by script. A key
  // goes first: when the last thing pressed was the pointer, a focus does not open the tooltip.
  await name.hover()
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  await name.press('End')
  await discard.focus()
  await expect(tooltip('Descartar cambios · Esc')).toBeVisible()
})
