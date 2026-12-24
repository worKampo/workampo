import { expect, type Locator, type Page, test } from '@playwright/test'
import { createUnit, ownNorthwind, units } from '../structure.test-support'
import { openRecord, openStructure, rowMenu, toast, unitRow } from './structure.page.test-support'

test.use({ locale: 'es-ES' })

// Ticket #617: the unit types every company has, translated and with an icon, next to the company's own.

const CORE = ['Sede', 'Área', 'Equipo', 'Edificio', 'Almacén']

const kindField = (surface: Locator) => surface.getByRole('combobox', { name: 'Tipo' })

// The row of a unit in any language: the list's name is translated.
const rowOf = (page: Page, name: string) =>
  page.getByRole('listitem').filter({ has: page.getByRole('link', { name, exact: true }) })

// What holds an icon and, as its only text, the type.
const withIcon = (page: Page, { row, kind }: { row: Locator; kind: string }) =>
  row.locator('*', { has: page.locator('svg'), hasText: new RegExp(`^\\s*${kind}\\s*$`) })

async function showsWithIcon(page: Page, shown: { row: Locator; kind: string }) {
  await expect(shown.row.getByText(shown.kind, { exact: true })).toBeVisible()
  await expect(withIcon(page, shown).first()).toBeVisible()
}

async function showsWithoutIcon(page: Page, shown: { row: Locator; kind: string }) {
  await expect(shown.row.getByText(shown.kind, { exact: true })).toBeVisible()
  await expect(withIcon(page, shown)).toHaveCount(0)
}

async function structureInEnglish(page: Page, slug: string) {
  const saved = await page.request.patch('/api/me', { data: { language: 'en' } })
  expect(saved.status()).toBe(200)
  await page.goto(`/c/${slug}/structure`)
  await expect(page.getByRole('heading', { level: 1, name: 'Structure' })).toBeVisible()
}

async function savedUnit(page: Page, { slug, name }: { slug: string; name: string }) {
  const items: { name: string; kind?: string }[] = await units(page.request, slug)

  return items.find((unit) => unit.name === name)
}

test('@id:companies-617-1 a company with no units is offered the five types of the core, each with its icon', async ({
  page,
}) => {
  const { company } = await ownNorthwind(page, { empty: true })
  await openStructure(page, company.slug)
  await page.getByRole('button', { name: 'Añadir unidad' }).click()
  const drawer = page.getByRole('dialog', { name: /Nueva unidad/ })

  await kindField(drawer).click()

  const options = page.getByRole('option')
  await expect(options).toHaveText(CORE)
  for (const name of CORE)
    await expect(
      page.getByRole('option', { name, exact: true }).locator('svg').first(),
    ).toBeVisible()
})

test('@id:companies-617-2 «edificio» typed by hand shows as «Edificio» with its icon, and as «Building» in English', async ({
  page,
}) => {
  const { company } = await ownNorthwind(page)
  const { slug } = company
  await openStructure(page, slug)
  await page.getByRole('button', { name: 'Nueva unidad' }).click()
  const drawer = page.getByRole('dialog', { name: /Nueva unidad/ })
  await drawer.getByRole('textbox', { name: 'Nombre' }).fill('Oficina Central')
  await kindField(drawer).fill('edificio')
  await drawer.getByRole('button', { name: 'Crear unidad' }).click()

  await expect(toast(page, 'Unidad creada')).toBeVisible()
  await showsWithIcon(page, { row: unitRow(page, 'Oficina Central'), kind: 'Edificio' })

  await structureInEnglish(page, slug)

  await showsWithIcon(page, { row: rowOf(page, 'Oficina Central'), kind: 'Building' })
})

test('@id:companies-617-3 «Departamento» shows without an icon in any language, and is listed after the types of the core', async ({
  page,
}) => {
  const { company } = await ownNorthwind(page)
  const { slug } = company
  await openStructure(page, slug)
  const record = await openRecord(page, 'Finanzas')
  await kindField(record).fill('Departamento')
  await kindField(record).press('Enter')
  await expect(toast(page, 'Tipo guardado')).toBeVisible()
  await record.getByRole('button', { name: 'Cerrar' }).click()

  await showsWithoutIcon(page, { row: unitRow(page, 'Finanzas'), kind: 'Departamento' })

  // The types in use («Sede», «Área») are not listed twice.
  const other = await openRecord(page, 'Sede Sur')
  await kindField(other).click()
  await expect(page.getByRole('option')).toHaveText([...CORE, 'Departamento'])
  await expect(
    page.getByRole('option', { name: 'Departamento', exact: true }).locator('svg'),
  ).toHaveCount(0)

  await structureInEnglish(page, slug)

  await showsWithoutIcon(page, { row: rowOf(page, 'Finanzas'), kind: 'Departamento' })
  // The history says the change in the reader's language too: the core's type translated, the own one as written.
  await page.goto(`/c/${slug}/history`)
  const change = page.getByRole('row').filter({ hasText: /Changed the unit.s type/ })
  await expect(change).toHaveCount(1)
  await change.getByRole('cell').first().click()
  await expect(page.getByRole('dialog')).toContainText(/Team[\s\S]*Departamento/)
})

const MISPLACED = '"Sede" no puede ir dentro de Almacén Norte.'

test('@id:companies-617-4 «Sede» typed in the record of a unit inside Almacén Norte stays in the field with its error and is not saved', async ({
  page,
}) => {
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  const { slug } = company
  const parentId = tree.almacenNorte
  await createUnit(page.request, { slug, parentId, name: 'Pasillo 1', kind: 'Zona' })
  await openStructure(page, slug)
  const record = await openRecord(page, 'Pasillo 1')
  const kind = kindField(record)

  // Not offered either, though other units of the company are sites.
  await kind.click()
  await expect(page.getByRole('option')).toHaveText([
    'Área',
    'Equipo',
    'Edificio',
    'Almacén',
    'Zona',
  ])

  await kind.fill('Sede')
  await kind.press('Enter')

  await expect(record.getByText(MISPLACED)).toBeVisible()
  await expect(kind).toHaveValue('Sede')
  await expect(kind).toHaveAttribute('aria-invalid', 'true')
  await expect(toast(page, 'Tipo guardado')).toHaveCount(0)
  expect(await savedUnit(page, { slug, name: 'Pasillo 1' })).toMatchObject({ kind: 'Zona' })
})

test('@id:companies-617-4 a new unit of type «Sede» inside Almacén Norte is not created, with the error in the field', async ({
  page,
}) => {
  const { company } = await ownNorthwind(page)
  const { slug } = company
  await openStructure(page, slug)
  await rowMenu(page, 'Almacén Norte').click()
  await page.getByRole('menuitem', { name: /Añadir (unidad )?dentro/ }).click()
  const drawer = page.getByRole('dialog')
  await drawer.getByRole('textbox', { name: 'Nombre' }).fill('Pasillo 1')
  await kindField(drawer).fill('Sede')

  await drawer.getByRole('button', { name: 'Crear unidad' }).click()

  await expect(drawer.getByText(MISPLACED)).toBeVisible()
  await expect(kindField(drawer)).toHaveAttribute('aria-invalid', 'true')
  await expect(toast(page, 'Unidad creada')).toHaveCount(0)
  expect(await savedUnit(page, { slug, name: 'Pasillo 1' })).toBeUndefined()
})
