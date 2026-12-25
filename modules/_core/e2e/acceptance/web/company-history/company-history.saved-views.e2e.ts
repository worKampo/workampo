import { expect, type Page, test } from '@playwright/test'
import {
  chooseAction,
  chooseView,
  currentView,
  filtersButton,
  openViews,
  params,
  savedGroup,
  saveView,
} from '../saved-views.test-support'
import { ownNorthwind } from '../structure.test-support'

test.use({ locale: 'es-ES' })

// Ticket #356: the views each person saves in Empresa › Historial, the table that has an order to save (the tree of
// Estructura has none). Creating the units writes the changes it shows.
const NAME = 'Mis almacenes'

const rowWith = (page: Page, text: string) =>
  page.getByRole('table').getByRole('row').filter({ hasText: text })
const when = (page: Page) => page.getByRole('columnheader', { name: /Cuándo/ })
const changeOrder = (page: Page) => when(page).getByRole('button').click()

// The history of Northwind, with the changes in Almacén Norte saved as «Mis almacenes» and that view on screen.
async function onMyView(page: Page) {
  const { company } = await ownNorthwind(page)
  await page.goto(`/c/${company.slug}/history`)
  await expect(rowWith(page, 'Sede Sur')).not.toHaveCount(0)
  await filtersButton(page).click()
  const panel = page.getByRole('dialog', { name: 'Filtros' })
  await panel.getByRole('button', { name: /^Dónde:/ }).click()
  await panel.getByRole('checkbox', { name: /Almacén Norte/ }).check()
  await panel.getByRole('button', { name: /^Mostrar/ }).click()
  await expect(rowWith(page, 'Sede Sur')).toHaveCount(0)

  return { company, viewId: await saveView(page, { name: NAME }) }
}

async function expectFiltered(page: Page) {
  await expect(
    page.getByRole('button', { name: /^Filtros de la vista: .*Almacén Norte/ }),
  ).toBeVisible()
  await expect(rowWith(page, 'Almacén Norte')).not.toHaveCount(0)
  await expect(rowWith(page, 'Sede Sur')).toHaveCount(0)
}

test('@id:companies-356-1 a view saved in Historial keeps its filters and is in «Guardadas» after a reload', async ({
  page,
}) => {
  const { viewId } = await onMyView(page)
  await expectFiltered(page)

  await page.reload()

  await expect(currentView(page, NAME)).toBeVisible()
  await expectFiltered(page)
  expect(params(page)).toEqual({ view: viewId })
  await openViews(page)
  const saved = savedGroup(page).getByRole('menuitemradio')
  await expect(saved).toHaveText([NAME])
  await expect(saved).toHaveAttribute('aria-checked', 'true')
})

test('@id:companies-356-3 «Guardar cambios» keeps the new order in «Mis almacenes», and «Guardar como nueva…» makes another view and leaves it as it was', async ({
  page,
}) => {
  const { viewId } = await onMyView(page)
  await expect(when(page)).toHaveAttribute('aria-sort', 'descending')

  await changeOrder(page)
  await expect(currentView(page, `${NAME}, editada`)).toBeVisible()
  await chooseAction(page, 'Guardar cambios')

  await expect(currentView(page, NAME)).toBeVisible()
  await expect.poll(() => params(page)).toEqual({ view: viewId })
  await page.reload()
  await expect(currentView(page, NAME)).toBeVisible()
  await expect(when(page)).toHaveAttribute('aria-sort', 'ascending')
  await expectFiltered(page)

  await changeOrder(page)
  await expect(currentView(page, `${NAME}, editada`)).toBeVisible()
  const newId = await saveView(page, { name: 'Lo último', action: 'Guardar como nueva…' })

  expect(newId).not.toBe(viewId)
  await expect(when(page)).toHaveAttribute('aria-sort', 'descending')
  await openViews(page)
  await expect(savedGroup(page).getByRole('menuitemradio')).toHaveText([NAME, 'Lo último'])
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toBeHidden()
  await chooseView(page, NAME)
  await expect(currentView(page, NAME)).toBeVisible()
  await expect(when(page)).toHaveAttribute('aria-sort', 'ascending')
  await expectFiltered(page)
})
