import { expect, type Page, test } from '@playwright/test'
import { addPeople, deactivate, isStaging, ownNorthwind } from '../structure.test-support'
import { figures, openStructure, unitRow } from './structure.page.test-support'

test.use({ locale: 'es-ES' })

// Ticket #396: the predefined views of Empresa › Estructura and its views button. The scenarios that give roles or
// deactivate a unit write into the local databases, so they do not run against a deployed environment.
const LOCAL_ONLY = 'roles and inactive units are written into the local database'

const compact = (page: Page) => page.getByRole('button', { name: 'Vistas', exact: true })
const named = (page: Page, name: string) =>
  page.getByRole('button', { name: `Vista: ${name}`, exact: true })
const removeView = (page: Page) => page.getByRole('button', { name: 'Quitar la vista' })
const filtersButton = (page: Page) => page.getByRole('button', { name: /^Filtros/ })
const viewOption = (page: Page, name: string) =>
  page.getByRole('menuitemradio', { name: new RegExp(name) })
const params = (page: Page) => Object.fromEntries(new URL(page.url()).searchParams)

async function chooseView(page: Page, name: string) {
  await compact(page).click()
  await viewOption(page, name).click()
}

// Northwind with «Finanzas» inactive, on the view «Unidades desactivadas».
async function onInactiveUnits(page: Page) {
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  await deactivate(company, tree.finanzas)
  await openStructure(page, company.slug)
  await chooseView(page, 'Unidades desactivadas')
  await expect(named(page, 'Unidades desactivadas')).toBeVisible()
}

test('@id:companies-396-1 choosing the figure «Unidades sin administrador» filters the tree, names the view and says the filter is the view’s', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  await addPeople(company, [{ name: 'Bea', role: 'admin', unitId: tree.sedeNorte }])
  await openStructure(page, company.slug)
  const cifras = await figures(page)

  await cifras.getByRole('radio', { name: /Unidades sin administrador/ }).click()

  await expect(unitRow(page, 'Sede Sur')).toBeVisible()
  await expect(unitRow(page, 'Almacén Norte')).toHaveCount(0)
  await expect(named(page, 'Unidades sin administrador')).toContainText(
    'Unidades sin administrador',
  )
  const filters = page.getByRole('button', {
    name: 'Filtros de la vista: Sin administrador',
    exact: true,
  })
  const count = filters.locator('[data-from-view="true"]')
  await expect(count).toHaveText('1')
  await expect(count).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(cifras.getByRole('radio', { name: /Unidades sin administrador/ })).toBeChecked()
})

test('@id:companies-396-2 with nothing in the URL the views button is only its icon, and «Unidades activas» is checked in its menu', async ({
  page,
}) => {
  const { company } = await ownNorthwind(page)
  await openStructure(page, company.slug)

  await expect(compact(page)).toHaveText('')
  await expect(removeView(page)).toHaveCount(0)
  await compact(page).click()

  const views = page.getByRole('menu').getByRole('group', { name: 'Predefinidas' })
  await expect(views.getByRole('menuitemradio')).toHaveCount(4)
  await expect(viewOption(page, 'Unidades activas')).toHaveAttribute('aria-checked', 'true')
  for (const name of ['Unidades sin administrador', 'Unidades desactivadas', 'Todas las unidades'])
    await expect(viewOption(page, name)).toHaveAttribute('aria-checked', 'false')
  await expect(page.getByRole('menuitem', { name: 'Restablecer vista' })).toHaveCount(0)
})

test('@id:companies-396-3 changing a filter of «Unidades desactivadas» marks it as edited, and «Restablecer vista» brings its filters back', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  await onInactiveUnits(page)
  const ofView = page.getByRole('button', {
    name: 'Filtros de la vista: Desactivada',
    exact: true,
  })
  await expect(ofView).toBeVisible()

  await filtersButton(page).click()
  const panel = page.getByRole('dialog', { name: 'Filtros' })
  await panel.getByRole('checkbox', { name: /Sin administrador/ }).click()
  await panel.getByRole('button', { name: /^Mostrar/ }).click()

  const edited = named(page, 'Unidades desactivadas, editada')
  await expect(edited).toBeVisible()
  const dot = edited.locator('[data-view-dot]')
  await expect(dot).toHaveCSS('width', '6px')
  await expect(dot).toHaveCSS('height', '6px')
  // The dot is painted with the token, whatever the theme gives it.
  expect(
    await dot.evaluate((element) => {
      const painted = getComputedStyle(element).backgroundColor
      element.setAttribute('style', 'background: var(--warn-dot)')
      const token = getComputedStyle(element).backgroundColor
      element.removeAttribute('style')

      return painted === token
    }),
  ).toBe(true)
  const changed = page.getByRole('button', { name: /^Filtros: .*Sin administrador/ })
  await expect(changed).toBeVisible()
  await expect(changed.locator('[data-from-view]')).toHaveCount(0)

  await edited.click()
  await page.getByRole('menuitem', { name: 'Restablecer vista' }).click()

  await expect(named(page, 'Unidades desactivadas')).toBeVisible()
  await expect(page.locator('[data-view-dot]')).toHaveCount(0)
  await expect(ofView).toBeVisible()
  await expect.poll(() => params(page)).toEqual({ view: 'off' })
})

test('@id:companies-396-4 the × «Quitar la vista» goes back to «Unidades activas», with no search nor changes', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  await onInactiveUnits(page)
  await page.getByRole('searchbox').fill('Fin')
  await expect.poll(() => params(page)).toEqual({ view: 'off', q: 'Fin' })

  await removeView(page).click()

  await expect(compact(page)).toBeVisible()
  await expect(removeView(page)).toHaveCount(0)
  await expect(page.locator('[data-view-dot]')).toHaveCount(0)
  await expect(page.getByRole('searchbox')).toHaveValue('')
  await expect(unitRow(page, 'Sede Norte')).toBeVisible()
  await expect(unitRow(page, 'Finanzas')).toHaveCount(0)
  await expect.poll(() => params(page)).toEqual({})
  await compact(page).click()
  await expect(viewOption(page, 'Unidades activas')).toHaveAttribute('aria-checked', 'true')
})

test('@id:companies-396-6 reloading «Todas las unidades» with a search shows the same, with only `view` and `q` in the URL', async ({
  page,
}) => {
  const { company } = await ownNorthwind(page)
  await openStructure(page, company.slug)
  await chooseView(page, 'Todas las unidades')
  await page.getByRole('searchbox').fill('Almacén')
  await expect.poll(() => params(page)).toEqual({ view: 'all', q: 'Almacén' })

  await page.reload()

  await expect(named(page, 'Todas las unidades, editada')).toBeVisible()
  await expect(page.getByRole('searchbox')).toHaveValue('Almacén')
  await expect(unitRow(page, 'Almacén Norte').locator('mark')).toHaveText('Almacén')
  expect(params(page)).toEqual({ view: 'all', q: 'Almacén' })
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('@id:companies-396-7 choosing «Unidades desactivadas» drops the views button, with its name, to its own line under the toolbar', async ({
    page,
  }) => {
    const { company } = await ownNorthwind(page)
    await openStructure(page, company.slug)
    const box = async (locator: ReturnType<Page['locator']>) => {
      const found = await locator.boundingBox()
      if (!found) throw new Error('not drawn')

      return found
    }
    // At home, only the icon, on the toolbar's line.
    const icon = await box(compact(page))
    const home = await box(filtersButton(page))
    expect(icon.y).toBeLessThan(home.y + home.height)
    expect(icon.y + icon.height).toBeGreaterThan(home.y)

    await chooseView(page, 'Unidades desactivadas')

    const button = named(page, 'Unidades desactivadas')
    await expect(button).toContainText('Unidades desactivadas')
    for (const above of [filtersButton(page), page.getByRole('searchbox')]) {
      const toolbar = await box(above)
      expect((await box(button)).y).toBeGreaterThanOrEqual(toolbar.y + toolbar.height)
    }
    await expect(page.getByRole('radiogroup', { name: 'Cifras' })).toHaveCount(0)
  })
})
