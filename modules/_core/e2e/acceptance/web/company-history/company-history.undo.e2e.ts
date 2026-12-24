import { expect, type Page, test } from '@playwright/test'
import { isStaging, ownNorthwind } from '../structure.test-support'
import { moveUnit } from './company-history.test-support'
import {
  nameOf,
  openEntry,
  otherAdmin,
  rename,
  rowsWith,
  withUnit,
} from './company-history.undo.test-support'

test.use({ locale: 'es-ES' })

// Ticket #662: «Deshacer» in the record of a change of Empresa › Historial.
const LOCAL_ONLY = 'another person is written into the local databases'
const RENAMED = 'Renombró la unidad'
const UNDONE = 'Deshizo el cambio de nombre'
const CHANGED_LATER = 'No se ha deshecho: ha cambiado después.'

const undoButton = (page: Page) =>
  page.getByRole('dialog').getByRole('button', { name: 'Deshacer', exact: true })

// «Oficina Centro», renamed «Oficina Norte» by Marc Puig, another admin of the company.
async function renamedByMarc(page: Page) {
  const { company, unitId } = await withUnit(page, 'Oficina Centro')
  const marc = await otherAdmin(company, 'Marc Puig')
  await rename(marc.api, { company, unitId, name: 'Oficina Norte' })

  return { company, unitId, marc }
}

test("@id:companies-662-2 «Deshacer» in the record of Marc's rename puts the name back, and the history links the undo to it", async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  // Writes into the local databases, each its own wrangler process.
  test.slow()
  const { company, unitId } = await renamedByMarc(page)

  await page.goto(`/c/${company.slug}/history`)
  const record = await openEntry(page, RENAMED)
  const marcs = new URL(page.url()).searchParams.get('entry') ?? ''
  await undoButton(page).click()

  await expect(page.getByRole('status').filter({ hasText: 'Cambio deshecho' })).toBeVisible()
  await expect(undoButton(page)).toHaveCount(0)
  await expect(record.getByRole('heading', { name: RENAMED })).toBeFocused()
  expect(await nameOf(page, { company, unitId })).toBe('Oficina Centro')

  await page.goto(`/c/${company.slug}/history`)
  const undo = await openEntry(page, UNDONE)
  await expect(undo).toContainText(
    'Deshizo un cambio de Marc Puig: el nombre vuelve a ser Oficina Centro.',
  )
  await undo.getByRole('link', { name: 'Ver el cambio que deshizo' }).click()

  await expect(page).toHaveURL(new RegExp(`[?&]entry=${marcs}`))
  const original = page.getByRole('dialog', { name: RENAMED })
  await expect(original.getByRole('heading', { name: 'Qué cambió' })).toBeVisible()
  await expect(original).toContainText('Marc Puig')
  await expect(undoButton(page)).toHaveCount(0)
})

test("@id:companies-662-3 Marc's rename has no «Deshacer» once the unit was renamed again; the later one has it", async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, unitId } = await renamedByMarc(page)
  await rename(page.request, { company, unitId, name: 'Oficina Este' })

  await page.goto(`/c/${company.slug}/history`)
  const marcs = await openEntry(page, RENAMED, 'Marc Puig')
  await expect(marcs.getByRole('heading', { name: 'Qué cambió' })).toBeVisible()
  await expect(undoButton(page)).toHaveCount(0)

  await page.goto(`/c/${company.slug}/history`)
  await openEntry(page, RENAMED, 'Ana')
  await expect(undoButton(page)).toBeVisible()
})

test('@id:companies-662-4 pressing «Deshacer» after someone else changed the name changes nothing and says so', async ({
  page,
}) => {
  test.skip(isStaging, LOCAL_ONLY)
  test.slow()
  const { company, unitId, marc } = await renamedByMarc(page)
  await page.goto(`/c/${company.slug}/history`)
  await openEntry(page, RENAMED)
  await expect(undoButton(page)).toBeVisible()
  await rename(marc.api, { company, unitId, name: 'Oficina Este' })

  await undoButton(page).click()

  const alert = page.getByRole('alert').filter({ hasText: CHANGED_LATER })
  await expect(alert).toBeVisible()
  await expect(alert.getByRole('button', { name: 'Reintentar' })).toHaveCount(0)
  // The view is read again: the change can no longer be undone.
  await expect(undoButton(page)).toHaveCount(0)
  expect(await nameOf(page, { company, unitId })).toBe('Oficina Este')
})

test('@id:companies-662-5 «Deshacer» on «Deshizo el cambio de nombre» brings back the name the first change put', async ({
  page,
}) => {
  const { company, unitId } = await withUnit(page, 'Oficina Centro')
  await rename(page.request, { company, unitId, name: 'Oficina Norte' })
  await page.goto(`/c/${company.slug}/history`)
  await openEntry(page, RENAMED)
  await undoButton(page).click()
  await expect(undoButton(page)).toHaveCount(0)
  expect(await nameOf(page, { company, unitId })).toBe('Oficina Centro')

  await page.goto(`/c/${company.slug}/history`)
  await openEntry(page, UNDONE)
  await undoButton(page).click()

  await expect(undoButton(page)).toHaveCount(0)
  expect(await nameOf(page, { company, unitId })).toBe('Oficina Norte')
})

// Whoever reads the history today may edit every unit, so no role gives this state: the record is served as the API
// answers it for a reader who may not (`canUndo`). The 403 of the undo itself is in undo-change.int.test.ts.
test('@id:companies-662-6 the record of a rename the reader may not edit has no «Deshacer»', async ({
  page,
}) => {
  const { company, unitId } = await withUnit(page, 'Oficina Centro')
  await rename(page.request, { company, unitId, name: 'Oficina Norte' })
  await page.goto(`/c/${company.slug}/history`)
  await openEntry(page, RENAMED)
  // As the server answers it, the owner can.
  await expect(undoButton(page)).toBeVisible()

  await page.route(/\/api\/t\/[^/]+\/history\/[^/?]+$/, async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, json: { ...(await response.json()), canUndo: false } })
  })
  await page.reload()

  const record = page.getByRole('dialog', { name: RENAMED })
  await expect(record.getByRole('heading', { name: 'Qué cambió' })).toBeVisible()
  await expect(undoButton(page)).toHaveCount(0)
})

test('@id:companies-662-8 «Movió la unidad» has no «Deshacer», unlike a rename', async ({
  page,
}) => {
  const { company, tree } = await ownNorthwind(page)
  if (!tree) throw new Error('no tree')
  const { slug } = company
  await rename(page.request, { company, unitId: tree.finanzas, name: 'Cuentas' })
  await moveUnit(page.request, { slug, unitId: tree.almacenNorte, parentId: tree.sedeSur })

  await page.goto(`/c/${slug}/history`)
  await openEntry(page, RENAMED)
  await expect(undoButton(page)).toBeVisible()

  await page.goto(`/c/${slug}/history`)
  await expect(rowsWith(page, 'Movió la unidad')).toHaveCount(1)
  const moved = await openEntry(page, 'Movió la unidad')
  await expect(moved.getByRole('heading', { name: 'Qué cambió' })).toBeVisible()
  await expect(undoButton(page)).toHaveCount(0)
})
