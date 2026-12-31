import { expect, type Page, test } from '@playwright/test'
import { isStaging } from '../structure.test-support'
import {
  nameOf,
  openEntry,
  otherAdmin,
  rename,
  undoButton,
  withDetail,
  withUnit,
} from './company-history.undo.test-support'

test.use({ locale: 'es-ES' })

// Ticket #662: «Deshacer» in the record of a change of Empresa › Historial.
const LOCAL_ONLY = 'another person is written into the local databases'
const RENAMED = 'Renombró la unidad'
const UNDONE = 'Deshizo el cambio de nombre'

// «Oficina Centro», renamed «Oficina Norte» by Marc Puig, another admin of the company.
async function renamedByMarc(page: Page) {
  const { company, unitId } = await withUnit(page, 'Oficina Centro')
  const marc = await otherAdmin(company, 'Marc Puig')
  await rename(marc.api, { company, unitId, name: 'Oficina Norte' })

  return { company, unitId }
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
  await withDetail(page, () =>
    undo.getByRole('link', { name: 'Ver el cambio que deshizo' }).click(),
  )

  await expect(page).toHaveURL(new RegExp(`[?&]entry=${marcs}`))
  const original = page.getByRole('dialog', { name: RENAMED })
  await expect(original.getByRole('heading', { name: 'Qué cambió' })).toBeVisible()
  await expect(original).toContainText('Marc Puig')
  await expect(undoButton(page)).toHaveCount(0)
})
