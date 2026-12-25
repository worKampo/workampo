import { type Browser, expect, type Page, test } from '@playwright/test'
import { currentUser } from '../../../../../../e2e/support/acceptance-support'
import {
  chooseAction,
  chooseView,
  compactViews,
  createView,
  currentView,
  fillViews,
  filtersButton,
  NAME_TAKEN,
  nameField,
  openViews,
  params,
  savedGroup,
  savedViews,
  saveView,
  submitName,
  viewAction,
  viewsButton,
} from '../saved-views.test-support'
import {
  addPeople,
  type Company,
  createUnit,
  isStaging,
  ownNorthwind,
} from '../structure.test-support'
import { signedInAs } from './structure.deactivate.test-support'
import { openStructure, toast, unitRow } from './structure.page.test-support'

test.use({ locale: 'es-ES' })

// Ticket #356: the views each person saves in Empresa › Estructura.
const LOCAL_ONLY = 'other people are written into the local databases'
const FULL = 'Has llegado al máximo de vistas guardadas de esta tabla'
const NAME = 'Mis almacenes'

const ofView = (page: Page, names: string) =>
  page.getByRole('button', { name: `Filtros de la vista: ${names}`, exact: true })

async function filterByKind(page: Page, kinds: readonly string[]) {
  await filtersButton(page).click()
  const panel = page.getByRole('dialog', { name: 'Filtros' })
  for (const kind of kinds)
    await panel.getByRole('checkbox', { name: new RegExp(`^${kind}`) }).click()
  await panel.getByRole('button', { name: /^Mostrar/ }).click()
}

// Northwind, with the units of type «Área» saved as «Mis almacenes» and that view on screen.
async function onMyView(page: Page) {
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  await openStructure(page, company.slug)
  await filterByKind(page, ['Área'])
  const viewId = await saveView(page, { name: NAME })

  return { company, tree, viewId }
}

// The home view, with no trace of a saved one.
async function expectHomeOnly(page: Page) {
  await expect(compactViews(page)).toBeVisible()
  await expect(filtersButton(page)).toHaveAccessibleName('Filtros')
  await openViews(page)
  await expect(page.getByRole('menuitemradio', { name: /^Unidades activas/ })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await expect(savedGroup(page)).toHaveCount(0)
  await expect(page.getByRole('menuitemradio', { name: NAME })).toHaveCount(0)
  await page.keyboard.press('Escape')
}

test('@id:companies-356-1 filtering by a type and saving it as «Mis almacenes» puts it in «Guardadas» and leaves it as the current view, unchanged', async ({
  page,
}) => {
  const { company } = await ownNorthwind(page)
  await openStructure(page, company.slug)
  // Nothing changed yet: nothing to save.
  await openViews(page)
  await expect(viewAction(page, 'Guardar vista…')).toHaveAttribute('aria-disabled', 'true')
  await page.keyboard.press('Escape')

  await filterByKind(page, ['Área'])
  await chooseAction(page, 'Guardar vista…')
  await expect(page.getByRole('dialog', { name: 'Guardar vista' })).toBeVisible()
  await nameField(page).fill(NAME)
  await expect(page.getByRole('dialog')).toContainText('13 / 40')
  await submitName(page, NAME)

  await expect(toast(page, 'Vista guardada')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(currentView(page, NAME)).toContainText(NAME)
  await expect(currentView(page, NAME)).toBeFocused()
  await expect(page.locator('[data-view-dot]')).toHaveCount(0)
  await expect(ofView(page, 'Área')).toBeVisible()
  await expect(unitRow(page, 'Almacén Norte')).toBeVisible()
  await expect(unitRow(page, 'Finanzas')).toHaveCount(0)
  await openViews(page)
  const saved = savedGroup(page).getByRole('menuitemradio')
  await expect(saved).toHaveCount(1)
  await expect(saved).toContainText(NAME)
  await expect(saved).toHaveAttribute('aria-checked', 'true')
  const { items } = await savedViews(page.request, { slug: company.slug, table: 'core.units' })
  expect(items.map(({ name }) => name)).toEqual([NAME])
  expect(params(page)).toEqual({ view: items[0]?.id })
})

test('@id:companies-356-2 saving another view as «mis ALMACENES» says the name is taken and saves nothing; neither an empty name nor a predefined one', async ({
  page,
}) => {
  const { company } = await onMyView(page)
  await page.getByRole('searchbox').fill('Norte')
  await expect(currentView(page, `${NAME}, editada`)).toBeVisible()
  await chooseAction(page, 'Guardar como nueva…')
  const dialog = page.getByRole('dialog')

  await submitName(page, 'mis ALMACENES')

  await expect(dialog.getByText(NAME_TAKEN)).toBeVisible()
  // Typing takes the error away.
  await nameField(page).fill('')
  await expect(dialog.getByText(NAME_TAKEN)).toHaveCount(0)
  await submitName(page, '')
  await expect(dialog.getByText('Escribe un nombre para la vista')).toBeVisible()
  await submitName(page, 'unidades ACTIVAS')
  await expect(dialog.getByText(NAME_TAKEN)).toBeVisible()
  const { items } = await savedViews(page.request, { slug: company.slug, table: 'core.units' })
  expect(items.map(({ name }) => name)).toEqual([NAME])
})

test('@id:companies-356-2 renaming a view checks the name too, and a free one stays with the same view', async ({
  page,
}) => {
  const { viewId } = await onMyView(page)
  await chooseAction(page, 'Renombrar vista…')
  const dialog = page.getByRole('dialog', { name: 'Renombrar vista' })
  await expect(nameField(page)).toHaveValue(NAME)

  await submitName(page, 'Unidades activas')
  await expect(dialog.getByText(NAME_TAKEN)).toBeVisible()
  await submitName(page, 'Mis naves')

  await expect(toast(page, 'Vista renombrada')).toBeVisible()
  await expect(currentView(page, 'Mis naves')).toBeVisible()
  expect(params(page)).toEqual({ view: viewId })
  await page.reload()
  await expect(currentView(page, 'Mis naves')).toBeVisible()
  await expect(ofView(page, 'Área')).toBeVisible()
})

test('@id:companies-356-4 deleting «Mis almacenes», once confirmed, takes it out of «Guardadas» and goes back to the home view', async ({
  page,
}) => {
  const { company } = await onMyView(page)
  const dialog = page.getByRole('alertdialog', { name: `¿Eliminar la vista «${NAME}»?` })

  await chooseAction(page, 'Eliminar vista')
  await expect(dialog).toContainText(
    'Se quita de tus vistas guardadas. Los datos de la tabla no cambian.',
  )
  await dialog.getByRole('button', { name: 'Cancelar' }).click()
  await expect(currentView(page, NAME)).toBeVisible()
  await chooseAction(page, 'Eliminar vista')
  await dialog.getByRole('button', { name: 'Eliminar', exact: true }).click()

  await expect(toast(page, 'Vista eliminada')).toBeVisible()
  await expectHomeOnly(page)
  await expect(unitRow(page, 'Finanzas')).toBeVisible()
  // It is not the last one used either.
  await openStructure(page, company.slug)
  await expectHomeOnly(page)
})

// The table as someone without that view finds it, on its own and from a link to it.
async function expectNotTheirs(page: Page, at: { slug: string; viewId: string; unit: string }) {
  for (const search of ['', `?view=${at.viewId}`]) {
    await page.goto(`/c/${at.slug}/structure${search}`)
    await expect(page.getByRole('heading', { level: 1, name: 'Estructura' })).toBeVisible()
    await expect(unitRow(page, at.unit)).toBeVisible()
    await expectHomeOnly(page)
  }
}

test('@id:companies-356-5 «Mis almacenes» is not seen by another person of Northwind Logistics, whose link to it opens the home view', async ({
  page,
  browser,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  const { company, viewId } = await onMyView(page)
  const [email = ''] = await addPeople(company, [
    { name: 'Bea', role: 'admin', unitId: company.id },
  ])
  const bea = await signedInAs(browser, email)

  await expectNotTheirs(bea.page, { slug: company.slug, viewId, unit: 'Finanzas' })

  await bea.context.close()
})

test('@id:companies-356-5 «Mis almacenes» of Northwind Logistics is not in «Granja Sur», another company of the same person', async ({
  page,
}) => {
  const { viewId } = await onMyView(page)
  const slug = `e2e-granja-${crypto.randomUUID().slice(0, 8)}`
  const created = await page.request.post('/api/companies', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    data: { name: 'Granja Sur', slug, defaultLanguage: 'es', userName: 'Ana' },
  })
  expect(created.status()).toBe(201)
  const farm = (await created.json()) as Company
  await createUnit(page.request, { slug, parentId: farm.id, name: 'Establo', kind: 'Edificio' })

  await expectNotTheirs(page, { slug, viewId, unit: 'Establo' })
})

// The same person on another device: a browser of its own, with nothing kept from the first one.
async function onAnotherDevice(page: Page, browser: Browser) {
  const { email } = await currentUser(page)

  return signedInAs(browser, email)
}

test('@id:companies-356-6 opening Estructura on another device enters «Mis almacenes», the last view used, without its unsaved changes', async ({
  page,
  browser,
}) => {
  const { company, viewId } = await onMyView(page)
  const { slug } = company
  const last = async () => (await savedViews(page.request, { slug, table: 'core.units' })).last
  // Another view in between, so that the last one is the one used, not the one just saved.
  await chooseView(page, 'Todas las unidades')
  await expect.poll(last).toBe('all')
  await chooseView(page, NAME)
  await expect.poll(last).toBe(viewId)
  await page.getByRole('searchbox').fill('Sur')
  await expect(currentView(page, `${NAME}, editada`)).toBeVisible()

  const other = await onAnotherDevice(page, browser)
  await openStructure(other.page, slug)

  await expect(currentView(other.page, NAME)).toBeVisible()
  await expect(ofView(other.page, 'Área')).toBeVisible()
  await expect(other.page.getByRole('searchbox')).toHaveValue('')
  await expect(unitRow(other.page, 'Almacén Norte')).toBeVisible()
  await expect(unitRow(other.page, 'Finanzas')).toHaveCount(0)
  await expect.poll(() => params(other.page)).toEqual({ view: viewId })

  // An address that names a view goes before the remembered one.
  await other.page.goto(`/c/${slug}/structure?view=all`)
  await expect(currentView(other.page, 'Todas las unidades')).toBeVisible()
  await expect(unitRow(other.page, 'Finanzas')).toBeVisible()
  await other.context.close()
})

test('@id:companies-356-7 «Mis almacenes» filters by a type no unit has any more: it opens with the rest of its filters, unchanged', async ({
  page,
}) => {
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  const { slug } = company
  const unitId = await createUnit(page.request, {
    slug,
    parentId: tree.sedeNorte,
    name: 'Nave vieja',
    kind: 'Bodega',
  })
  await openStructure(page, slug)
  await filterByKind(page, ['Área', 'Bodega'])
  const viewId = await saveView(page, { name: NAME })
  await expect(unitRow(page, 'Nave vieja')).toBeVisible()
  const changed = await page.request.patch(`/api/t/${slug}/units/${unitId}`, {
    data: { kind: 'Zona' },
  })
  expect(changed.ok()).toBe(true)

  await page.goto(`/c/${slug}/structure?view=${viewId}`)

  await expect(currentView(page, NAME)).toBeVisible()
  await expect(ofView(page, 'Área')).toBeVisible()
  await expect(unitRow(page, 'Almacén Norte')).toBeVisible()
  for (const name of ['Nave vieja', 'Finanzas']) await expect(unitRow(page, name)).toHaveCount(0)
  expect(params(page)).toEqual({ view: viewId })
})

test('@id:companies-356-8 with the most views one can save, «Guardar vista…» and «Guardar como nueva…» are disabled and their tooltip says why', async ({
  page,
}) => {
  // One request for each view up to the cap.
  test.slow()
  const { company } = await ownNorthwind(page)
  await fillViews(page.request, company.slug)
  const over = await createView(page.request, { slug: company.slug, name: 'Una más' })
  expect(over.status()).toBe(409)
  expect(await over.json()).toMatchObject({ code: 'companies.too_many_views' })
  await openStructure(page, company.slug)
  const expectFull = async (action: string) => {
    const item = viewAction(page, action)
    await expect(item).toHaveAttribute('aria-disabled', 'true')
    await item.hover()
    await expect(page.getByRole('tooltip').filter({ hasText: FULL })).toBeVisible()
    // Pressing it does nothing and the menu stays.
    await item.click({ force: true })
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(item).toBeVisible()
  }

  // With a change, so that only the cap disables it.
  await filterByKind(page, ['Área'])
  await openViews(page)
  await expectFull('Guardar vista…')
  await page.keyboard.press('Escape')

  await chooseView(page, 'Vista 001')
  await expect(currentView(page, 'Vista 001')).toBeVisible()
  await page.getByRole('searchbox').fill('Norte')
  await expect(viewsButton(page)).toHaveAccessibleName('Vista: Vista 001, editada')
  await openViews(page)
  await expectFull('Guardar como nueva…')
  // What is already saved can still change.
  await expect(viewAction(page, 'Guardar cambios')).not.toHaveAttribute('aria-disabled', 'true')
})
